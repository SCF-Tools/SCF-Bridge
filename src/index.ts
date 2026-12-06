import { DiscordApproach } from './adapters/discord.ts';
import { MinecraftApproach } from './adapters/minecraft.ts';
import { loadConfig } from './config.ts';
import { Relay } from './relay.ts';

async function main() {
    const config = loadConfig();
    const relay = new Relay({
        discord: () => new DiscordApproach(config.discord),
        minecraft: () => new MinecraftApproach(config.minecraft, config.discord.channels)
    }, () => process.exit(1));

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
