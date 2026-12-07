import axios from "axios";
import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'fweight',
    aliases: ['fw', 'farmingweight'],
    description: 'Sends your farming weight.',
    options: [
        {
            name: 'username',
            description: 'Minecraft username',
            required: false
        }
    ],

    async run(command: CommandContext) {
        const { channel, args: rawArgs, send } = command;
        let { username } = command;
        const { mojang } = command.services;
        try {
            let passed_username = rawArgs[0];
            username = passed_username || username;
            const player_uuid = (await mojang.getUser(username)).uuid;

            const { data } = await axios.get<{ profiles?: { profileId: string; totalWeight?: number }[] }>(
                `https://api.elitebot.dev/Weight/${player_uuid}`, { timeout: 15_000 }
            ).catch(() => { throw 'No player with that IGN found.'; });

            const top = (data?.profiles ?? []).reduce<{ profileId: string; totalWeight?: number } | undefined>(
                (best, profile) => (profile.totalWeight ?? 0) >= (best?.totalWeight ?? 0) ? profile : best,
                undefined
            );

            const weight = (top?.totalWeight ?? 0).toFixed(2);
            let position = 'N/A';
            if (top) {
                try {
                    const { data } = await axios.get<{ ranks?: { farmingweight?: { rank?: number } } }>(
                        `https://api.elitebot.dev/leaderboards/${player_uuid}/${encodeURIComponent(top.profileId)}`, { timeout: 15_000 }
                    );
                    const rank = data.ranks?.farmingweight?.rank;
                    if (rank !== undefined && rank !== -1) position = `#${rank}`;
                } catch {
                    // Show the weight even if the leaderboard is unavailable.
                }
            }

            send(
                `/${channel} ${username}'s Farming Weight: ${weight}. Leaderboard: ${position}.`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
