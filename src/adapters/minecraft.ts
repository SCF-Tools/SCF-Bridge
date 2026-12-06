import mineflayer from 'mineflayer';
import type { Bot } from 'mineflayer';
import type { Approach, Dispatch } from '../dispatcher.ts';
import type { ChatChannels, DispatchedEvent } from '../events.ts';
import { formatMinecraftChat, parseHypixelChat } from './hypixel-chat.ts';

interface MinecraftConfig {
    readonly username: string;
    readonly profilesFolder: string;
}

export class MinecraftApproach implements Approach {
    readonly id = 'minecraft';
    private bot?: Bot;
    private ready = false;
    private reconnect?: NodeJS.Timeout;
    private readonly config: MinecraftConfig;
    private readonly channels: ChatChannels;

    constructor(config: MinecraftConfig, channels: ChatChannels) {
        this.config = config;
        this.channels = channels;
    }

    start(dispatch: Dispatch) {
        if (!this.bot && !this.reconnect) this.connect(dispatch);
    }

    stop() {
        clearTimeout(this.reconnect);
        this.reconnect = undefined;
        const bot = this.bot;
        this.bot = undefined;
        this.ready = false;
        bot?.end('shutdown');
    }

    handleEvent(event: DispatchedEvent) {
        if (
            event.type !== 'discord.message' || event.cancellation ||
            !this.channels[event.channel] || !this.ready || !this.bot
        ) return 'skipped';

        const command = formatMinecraftChat(event.channel, event.author, event.text);
        if (!command) return 'skipped';

        this.bot.chat(command);
        return 'processed';
    }

    private connect(dispatch: Dispatch) {
        const bot = mineflayer.createBot({
            host: 'mc.hypixel.net',
            auth: 'microsoft',
            username: this.config.username,
            profilesFolder: this.config.profilesFolder,
            version: '1.8.9',
            viewDistance: 'tiny'
        });
        this.bot = bot;
        let kicked = false;

        bot.once('login', () => {
            if (this.bot !== bot) bot.end('shutdown');
        });
        bot.once('spawn', () => {
            if (this.bot !== bot || kicked) return;
            this.ready = true;
            console.info(`[minecraft] Ready as ${bot.username}`);
        });
        bot.on('error', (error) => console.error('[minecraft] Client error', error));
        bot.on('kicked', () => {
            if (this.bot !== bot) return;
            this.ready = false;
            kicked = true;
            console.warn('[minecraft] Kicked by Hypixel. Restart the bridge after checking the account.');
        });
        bot.once('end', (reason) => {
            if (this.bot !== bot) return;
            this.ready = false;
            this.bot = undefined;
            console.warn(`[minecraft] Disconnected (${reason})`);
            if (kicked) return;

            this.reconnect = setTimeout(() => {
                this.reconnect = undefined;
                try {
                    this.connect(dispatch);
                } catch (error) {
                    console.error('[minecraft] Reconnect failed', error);
                    this.stop();
                }
            }, 10_000);
        });
        bot.on('messagestr', (line) => {
            if (this.bot !== bot || !this.ready) return;

            const chat = parseHypixelChat(line);
            if (!chat || !this.channels[chat.channel] || chat.author.toLowerCase() === bot.username.toLowerCase()) return;

            dispatch({ type: 'minecraft.message', source: 'minecraft', ...chat })
                .catch((error: unknown) => console.error('[minecraft] Ingress failed', error));
        });
    }
}
