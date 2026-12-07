import { formatUsername } from "../render/helperFunctions.ts";
import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'level',
    aliases: ['lvl'],
    description: 'Skyblock Level of specified user.',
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

            const experience = data.profile.leveling?.experience ?? 0;
            send(`/${channel} ${username}'s Skyblock Level: ${experience ? experience / 100 : 0}`);
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
