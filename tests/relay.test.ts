import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { ChannelType, Client, Events } from 'discord.js';
import mineflayer from 'mineflayer';
import { DiscordApproach } from '../src/adapters/discord.ts';
import { MinecraftApproach } from '../src/adapters/minecraft.ts';
import { createDispatcher } from '../src/dispatcher.ts';
import type { DispatchResult } from '../src/dispatcher.ts';
import type { BridgeEvent } from '../src/events.ts';

test('Discord and Minecraft adapters relay through the dispatcher using mocked platform clients', async (t) => {
    const channels = { guild: 'guild-channel', officer: 'officer-channel' };
    const outgoingDiscord: { channel: string; content: string; allowedMentions: unknown }[] = [];
    let officerPrivate = true;
    const discordChannels = new Map(
        Object.values(channels).map((id) => [id, {
            id,
            type: ChannelType.GuildText,
            guildId: 'server',
            guild: { roles: { everyone: 'everyone' } },
            permissionsFor: (role: string) => ({
                has: () => role !== 'everyone' || id !== channels.officer || !officerPrivate
            }),
            send: async (message: { content: string; allowedMentions: unknown }) => {
                outgoingDiscord.push({ channel: id, ...message });
            }
        }])
    );
    let client: Client | undefined;
    t.mock.method(Client.prototype, 'login', async function (this: Client) {
        client = this;
        Reflect.set(this, 'user', { id: 'relay' });
        t.mock.method(this.channels, 'fetch', async (id: string) => discordChannels.get(id));
        t.mock.method(this.channels.cache, 'get', (id: string) => discordChannels.get(id));
        return 'token';
    });
    t.mock.method(Client.prototype, 'isReady', () => true);
    t.mock.method(Client.prototype, 'destroy', async () => {});
    const outgoingMinecraft: string[] = [];
    const bot = Object.assign(new EventEmitter(), {
        username: 'RelayBot',
        chat: (command: string) => outgoingMinecraft.push(command),
        end: () => {}
    });
    t.mock.method(mineflayer, 'createBot', () => bot);

    const discord = new DiscordApproach({ guildId: 'server', token: 'token', channels });
    const minecraft = new MinecraftApproach({ username: 'bot', profilesFolder: 'unused' }, channels);
    const dispatch = createDispatcher([discord, minecraft]);
    const calls: Promise<DispatchResult>[] = [];
    const emit = (event: BridgeEvent) => {
        const result = dispatch(event);
        calls.push(result);
        return result;
    };

    try {
        await discord.start(emit);
        minecraft.start(emit);
        const gateway = client;
        assert.ok(gateway);
        const message = {
            author: { id: 'sender', username: 'Example', bot: false },
            webhookId: null,
            guildId: 'server',
            channelId: channels.guild,
            cleanContent: 'hello'
        };

        const receiveDiscord = (incoming = message) =>
            Reflect.apply(gateway.emit, gateway, [Events.MessageCreate, incoming]);
        receiveDiscord();
        assert.equal((await calls.at(-1))?.results.minecraft, 'skipped');

        bot.emit('spawn');
        receiveDiscord();
        assert.equal((await calls.at(-1))?.results.minecraft, 'processed');
        assert.deepEqual(outgoingMinecraft, ['/gc Example » hello']);

        const callCount = calls.length;
        receiveDiscord({ ...message, author: { ...message.author, bot: true } });
        bot.emit('messagestr', 'Guild > RelayBot: Example » hello');
        assert.equal(calls.length, callCount);

        bot.emit('messagestr', 'Officer > Example: hello @everyone');
        assert.equal((await calls.at(-1))?.results.discord, 'processed');
        assert.deepEqual(outgoingDiscord, [{
            channel: channels.officer,
            content: 'Example » hello @everyone',
            allowedMentions: { parse: [] }
        }]);

        officerPrivate = false;
        bot.emit('messagestr', 'Officer > Example: confidential');
        const result = await calls.at(-1);
        assert.equal(result?.results.discord, 'error');
        assert.equal(result?.errors[0]?.approach, 'discord');
        assert.equal(outgoingDiscord.length, 1);

        bot.emit('end', 'connection lost');
        receiveDiscord();
        assert.equal((await calls.at(-1))?.results.minecraft, 'skipped');
    } finally {
        minecraft.stop();
        await discord.stop();
    }
});
