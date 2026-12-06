import { once } from 'node:events';
import { ChannelType, Client, Events, GatewayIntentBits, PermissionFlagsBits, escapeMarkdown } from 'discord.js';
import type { Message, TextChannel } from 'discord.js';
import type { Approach, Dispatch } from '../dispatcher.ts';
import type { ChatChannel, ChatChannels, DispatchedEvent } from '../events.ts';

interface DiscordConfig {
    readonly token: string;
    readonly guildId: string;
    readonly channels: ChatChannels;
}

export class DiscordApproach implements Approach {
    readonly id = 'discord';
    private readonly client = new Client({
        intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
    });
    private readonly scopes = new Map<string, ChatChannel>();
    private readonly config: DiscordConfig;
    private readonly lifecycle = new AbortController();

    constructor(config: DiscordConfig) {
        this.config = config;
    }

    async start(dispatch: Dispatch) {
        this.client.on(Events.Error, (error) => console.error('[discord] Client error', error));
        this.client.on(Events.MessageCreate, (message) => {
            this.receive(message, dispatch).catch((error: unknown) => console.error('[discord] Ingress failed', error));
        });

        await this.client.login(this.config.token);
        const signal = this.lifecycle.signal;
        if (!this.client.isReady()) await once(this.client, Events.ClientReady, { signal });
        const botId = this.client.user?.id;
        if (!botId) throw new Error('Discord login ended before the client became ready.');
        const scopes: [string, ChatChannel][] = [];
        for (const scope of ['guild', 'officer'] as const) {
            const id = this.config.channels[scope];
            if (!id) continue;

            const channel = await this.client.channels.fetch(id);
            signal.throwIfAborted();
            if (channel?.type !== ChannelType.GuildText || channel.guildId !== this.config.guildId) {
                throw new Error(`The Discord ${scope} route requires a text channel in the configured server.`);
            }
            const botPermissions = channel.permissionsFor(botId);
            if (!botPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
                throw new Error(`The Discord bot needs View Channel and Send Messages in the ${scope} channel.`);
            }
            if (scope === 'officer' && !this.isPrivate(channel)) {
                throw new Error('Deny View Channel to @everyone in the Discord officer channel.');
            }
            scopes.push([id, scope]);
        }
        for (const [id, scope] of scopes) this.scopes.set(id, scope);
        console.info('[discord] Relay channels ready');
    }

    stop() {
        this.lifecycle.abort();
        this.scopes.clear();
        return this.client.destroy();
    }

    async handleEvent(event: DispatchedEvent) {
        if (event.type !== 'minecraft.message' || event.cancellation || !this.client.isReady()) return 'skipped';

        const id = this.config.channels[event.channel];
        if (!id || !this.scopes.has(id)) return 'skipped';
        const channel = this.client.channels.cache.get(id);
        if (channel?.type !== ChannelType.GuildText || channel.guildId !== this.config.guildId) return 'skipped';
        if (event.channel === 'officer' && !this.isPrivate(channel)) {
            throw new Error('The Discord officer channel must be private.');
        }

        await channel.send({
            content: `${escapeMarkdown(event.author)} » ${escapeMarkdown(event.text)}`,
            allowedMentions: { parse: [] }
        });
        return 'processed';
    }

    private async receive(message: Message, dispatch: Dispatch) {
        const scope = this.scopes.get(message.channelId);
        if (!scope || message.guildId !== this.config.guildId || message.author.bot || message.webhookId) return;
        if (scope === 'officer' && (message.channel.type !== ChannelType.GuildText || !this.isPrivate(message.channel))) {
            throw new Error('The Discord officer channel must be private.');
        }

        const text = message.cleanContent.trim();
        if (!text) return;

        const result = await dispatch({
            type: 'discord.message',
            source: 'discord',
            channel: scope,
            authorId: message.author.id,
            author: message.member?.displayName ?? message.author.username,
            text
        });
        if (!result.event.cancellation && result.results.minecraft === 'skipped') {
            console.warn('[discord] Minecraft skipped a relay message');
        }
    }

    private isPrivate(channel: TextChannel) {
        return channel.permissionsFor(channel.guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel) === false;
    }
}
