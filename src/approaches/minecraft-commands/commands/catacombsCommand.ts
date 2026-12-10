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

            const dungeons = await getDungeons(data.profile);

            if (dungeons == null) {
                // eslint-disable-next-line no-throw-literal
                throw `${username} has never played dungeons on ${data.profileData.cute_name}.`;
            }

            const { classes, level, secrets, completions } = dungeons;
            const average = classes.reduce((total, entry) => total + entry.levelWithProgress, 0) / classes.length;
            const classLevels = classes.map(({ name, level }) => `${level}${name[0]?.toUpperCase()}`).join(', ');
            const secretsPerRun = completions ? (secrets / completions).toFixed(2) : 'N/A';

            send(
                `/${channel} ${username}'s Catacombs: ${level.toFixed(2)} | Class Average: ${average.toFixed(2)} (${classLevels}) | Secrets: ${formatNumber(secrets, 1)} (${secretsPerRun} S/R)`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
