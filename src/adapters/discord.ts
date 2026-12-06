import { once } from 'node:events';
import { ChannelType, Client, Events, GatewayIntentBits, PermissionFlagsBits, escapeMarkdown } from 'discord.js';
import type { Message } from 'discord.js';
import type { Approach, Dispatch, DispatchMetadata, ReadonlyEvent } from '../dispatcher.ts';
import type { BridgeEvent, ChatChannel, ChatChannels } from '../events.ts';

interface DiscordConfig {
    readonly token: string;
    readonly guildId: string;
    readonly channels: ChatChannels;
}

export class DiscordApproach implements Approach<BridgeEvent> {
    readonly id: string;
    private readonly client = new Client({
        intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
    });
    private readonly scopes = new Map<string, ChatChannel>();
    private readonly config: DiscordConfig;
    private readonly lifecycle = new AbortController();

    constructor(id: string, config: DiscordConfig) {
        this.id = id;
        this.config = config;
    }

    async start(dispatch: Dispatch<BridgeEvent>) {
        this.client.on(Events.Error, (error) => console.error(`[${this.id}] Client error`, error));
        this.client.on(Events.MessageCreate, (message) => {
            this.receive(message, dispatch).catch((error: unknown) => console.error(`[${this.id}] Ingress failed`, error));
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
            scopes.push([id, scope]);
        }
        for (const [id, scope] of scopes) this.scopes.set(id, scope);
        console.info(`[${this.id}] Relay channels ready`);
    }

    stop() {
        this.lifecycle.abort();
        this.scopes.clear();
        return this.client.destroy();
    }

    async handleEvent(event: ReadonlyEvent<BridgeEvent>, { cancellation }: DispatchMetadata) {
        if (event.type !== 'chat.message' || event.source === this.id || cancellation || !this.client.isReady()) {
            return 'skipped';
        }

        const id = this.config.channels[event.channel];
        if (!id || !this.scopes.has(id)) return 'skipped';
        const channel = this.client.channels.cache.get(id);
        if (channel?.type !== ChannelType.GuildText || channel.guildId !== this.config.guildId) return 'skipped';

        await channel.send({
            content: `${escapeMarkdown(event.author)} » ${escapeMarkdown(event.text)}`,
            allowedMentions: { parse: [] }
        });
        return 'processed';
    }

    private async receive(message: Message, dispatch: Dispatch<BridgeEvent>) {
        const scope = this.scopes.get(message.channelId);
        if (!scope || message.guildId !== this.config.guildId || message.author.bot || message.webhookId) return;

        const text = message.cleanContent.trim();
        if (!text) return;

        await dispatch({
            type: 'chat.message',
            source: this.id,
            channel: scope,
            authorId: message.author.id,
            author: message.member?.displayName ?? message.author.username,
            text
        });
    }
}
