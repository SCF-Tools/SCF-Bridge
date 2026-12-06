import { DiscordApproach } from './adapters/discord.ts';
import { MinecraftApproach } from './adapters/minecraft.ts';
import { loadConfig } from './config.ts';
import { createDispatcher } from './dispatcher.ts';
import type { Dispatch } from './dispatcher.ts';

async function main() {
    const config = loadConfig();
    const discord = new DiscordApproach(config.discord);
    const minecraft = new MinecraftApproach(config.minecraft, config.discord.channels);
    const dispatch = createDispatcher([discord, minecraft]);
    let stopping = false;

    const emit: Dispatch = async (event) => {
        const result = await dispatch(event);
        for (const { approach, phase, error } of result.errors) {
            console.error(`[${approach}] ${phase} failed for ${event.type}`, error);
        }
        return result;
    };

    async function stop() {
        if (stopping) return;
        stopping = true;
        try {
            minecraft.stop();
        } finally {
            await discord.stop();
        }
    }

    function shutdown() {
        stop().catch((error: unknown) => {
            console.error('Bridge shutdown failed', error);
            process.exitCode = 1;
        });
    }

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    try {
        await discord.start(emit);
        if (!stopping) minecraft.start(emit);
    } catch (error) {
        if (!stopping) {
            await stop();
            throw error;
        }
    }
}

main().catch((error: unknown) => {
    console.error('Bridge startup failed', error);
    process.exitCode = 1;
});
