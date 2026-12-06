import mineflayer from 'mineflayer';
import type { Bot } from 'mineflayer';
import type { Approach, Dispatch, DispatchMetadata, ReadonlyEvent } from '../dispatcher.ts';
import type { BridgeEvent, ChatChannels } from '../events.ts';
import { formatMinecraftChat, hypixelKickRestriction, isHypixelMute, parseHypixelChat } from './hypixel-chat.ts';

interface MinecraftConfig {
    readonly username: string;
    readonly profilesFolder: string;
}

export class MinecraftApproach implements Approach<BridgeEvent> {
    readonly id: string;
    private bot?: Bot;
    private loggedIn = false;
    private ready = false;
    private reconnect?: NodeJS.Timeout;
    private readonly config: MinecraftConfig;
    private readonly channels: ChatChannels;

    constructor(id: string, config: MinecraftConfig, channels: ChatChannels) {
        this.id = id;
        this.config = config;
        this.channels = channels;
    }

    start(dispatch: Dispatch<BridgeEvent>) {
        if (!this.bot && !this.reconnect) this.tryConnect(dispatch);
    }

    async stop() {
        clearTimeout(this.reconnect);
        this.reconnect = undefined;
        const bot = this.bot;
        const ended = bot && this.loggedIn ? new Promise<void>((resolve) => bot.once('end', () => resolve())) : undefined;
        this.bot = undefined;
        this.loggedIn = false;
        this.ready = false;
        bot?.end('shutdown');
        await ended;
    }

    handleEvent(event: ReadonlyEvent<BridgeEvent>, { cancellation }: DispatchMetadata) {
        if (
            event.type !== 'chat.message' || event.source === this.id || cancellation ||
            !this.channels[event.channel] || !this.ready || !this.bot
        ) return 'skipped';

        const command = formatMinecraftChat(event.channel, event.author, event.text);
        if (!command) return 'skipped';

        this.bot.chat(command);
        return 'processed';
    }

    private connect(dispatch: Dispatch<BridgeEvent>) {
        const bot = mineflayer.createBot({
            host: 'mc.hypixel.net',
            auth: 'microsoft',
            username: this.config.username,
            profilesFolder: this.config.profilesFolder,
            version: '1.8.9',
            viewDistance: 'tiny'
        });
        this.bot = bot;
        let restricted = false;
        const shutdown = (restriction: 'ban' | 'mute') => {
            if (restricted) return;
            restricted = true;
            this.ready = false;
            dispatch({
                type: 'SHUTDOWN',
                source: this.id,
                reason: `Hypixel ${restriction} detected`,
                flags: { zombie: true }
            }).catch((error: unknown) => console.error(`[${this.id}] Shutdown dispatch failed`, error));
        };

        bot.once('login', () => {
            if (this.bot !== bot) {
                bot.end('shutdown');
                return;
            }
            this.loggedIn = true;
        });
        bot.once('spawn', () => {
            if (this.bot !== bot || restricted) return;
            this.ready = true;
            console.info(`[${this.id}] Ready as ${bot.username}`);
        });
        bot.on('error', (error) => {
            console.error(`[${this.id}] Client error`, error);
            if (this.bot === bot && !this.loggedIn && !restricted) {
                this.bot = undefined;
                bot.end('reconnect');
                this.scheduleReconnect(dispatch);
            }
        });
        bot.on('kicked', (reason) => {
            if (this.bot !== bot) return;
            this.ready = false;
            const restriction = hypixelKickRestriction(reason);
            if (restriction) shutdown(restriction);
            else console.warn(`[${this.id}] Kicked by Hypixel. Reconnecting after disconnect.`);
        });
        bot.once('end', (reason) => {
            if (this.bot !== bot) return;
            this.loggedIn = false;
            this.ready = false;
            this.bot = undefined;
            console.warn(`[${this.id}] Disconnected (${reason})`);
            if (!restricted) this.scheduleReconnect(dispatch);
        });
        bot.on('messagestr', (line) => {
            if (this.bot !== bot || restricted) return;
            if (isHypixelMute(line)) {
                shutdown('mute');
                return;
            }
            if (!this.ready) return;

            const chat = parseHypixelChat(line);
            if (!chat || !this.channels[chat.channel] || chat.author.toLowerCase() === bot.username.toLowerCase()) return;

            dispatch({ type: 'chat.message', source: this.id, ...chat })
                .catch((error: unknown) => console.error(`[${this.id}] Ingress failed`, error));
        });
    }

    private scheduleReconnect(dispatch: Dispatch<BridgeEvent>) {
        this.reconnect = setTimeout(() => {
            this.reconnect = undefined;
            this.tryConnect(dispatch);
        }, 10_000);
    }

    private tryConnect(dispatch: Dispatch<BridgeEvent>) {
        try {
            this.connect(dispatch);
        } catch (error) {
            console.error(`[${this.id}] Connection failed`, error);
            this.scheduleReconnect(dispatch);
        }
    }
}
