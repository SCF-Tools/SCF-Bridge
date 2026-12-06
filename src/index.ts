import { DiscordApproach } from './adapters/discord.ts';
import { MinecraftApproach } from './adapters/minecraft.ts';
import { loadConfig } from './config.ts';
import type { BridgeEvent } from './events.ts';
import { Relay } from './relay.ts';

async function main() {
    const config = loadConfig();
    const relay = new Relay<BridgeEvent>({
        discord: () => new DiscordApproach('discord', config.discord),
        minecraft: () => new MinecraftApproach('minecraft', config.minecraft, config.discord.channels)
    }, async ({ event, cancellation }, stop) => {
        if (event.type !== 'SHUTDOWN' || cancellation) return;

        console.warn(`[${event.source}] Shutdown: ${event.reason}`);
        if (event.flags.zombie) {
            await stop(event.source);
            return;
        }

        try {
            if (await stop()) process.exit(1);
        } catch (error) {
            console.error('Bridge shutdown failed', error);
            process.exit(1);
        }
    });

    function shutdown() {
        relay.stop().catch((error: unknown) => {
            console.error('Bridge shutdown failed', error);
            process.exitCode = 1;
        });
    }

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    await relay.start();
}

main().catch((error: unknown) => {
    console.error('Bridge startup failed', error);
    process.exitCode = 1;
});
