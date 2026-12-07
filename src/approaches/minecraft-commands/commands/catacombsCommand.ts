import getDungeons from "../data/stats/dungeons.ts";
import { formatNumber, formatUsername } from "../render/helperFunctions.ts";
import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'catacombs',
    aliases: ['cata', 'dungeons'],
    description: 'Skyblock Dungeons Stats of specified user.',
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
        const { hypixel } = command.services;
        try {
            username = rawArgs[0] || username;

            const data = await hypixel.skyblock.getLatest(username);

            username = formatUsername(username, data.profileData?.game_mode);

            const dungeons = getDungeons(data.profile);

            if (dungeons == null) {
                // eslint-disable-next-line no-throw-literal
                throw `${username} has never played dungeons on ${data.profileData.cute_name}.`;
            }

            const { floors, MASTER_MODE_FLOORS } = dungeons.catacombs;
            const completions = [...Object.values(floors), ...Object.values(MASTER_MODE_FLOORS)]
                .reduce((total, floor) => total + floor.completions, 0);

            const level = (dungeons.catacombs.skill.levelWithProgress || 0).toFixed(2);
            const classAvrg = (
                Object.values(dungeons.classes).reduce(
                    (total, { levelWithProgress = 0 }) => total + levelWithProgress,
                    0
                ) / Object.keys(dungeons.classes).length
            ).toFixed(2);

            const SR = completions ? (dungeons.secrets_found / completions).toFixed(2) : 'N/A';

            send(
                `/${channel} ${username}'s Catacombs: ${level} | Class Average: ${classAvrg} (${
                    dungeons.classes.healer.level
                }H, ${dungeons.classes.mage.level}M, ${dungeons.classes.berserk.level}B, ${dungeons.classes.archer.level}A, ${
                    dungeons.classes.tank.level
                }T) | Secrets: ${formatNumber(dungeons.secrets_found ?? 0, 1)} (${SR} S/R)`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
