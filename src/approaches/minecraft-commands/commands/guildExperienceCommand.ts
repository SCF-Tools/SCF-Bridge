import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'guildexp',
    aliases: ['gexp'],
    description: 'Guilds experience of specified user.',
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
        const { getUUID, hypixel } = command.services;
        username = rawArgs[0] || username;

        try {
            const uuid = await getUUID(username);
            const guild = await hypixel.getGuild('player', uuid);
            if(guild?.members == undefined){
                throw "Player is not in a guild!";
            }
            const player = (guild?.members ?? {}).find((member) => member.uuid == uuid);

            if (player === undefined) {
                // eslint-disable-next-line no-throw-literal
                throw 'Player is not in the Guild.';
            }

            send(
                `/${channel} ${username}'s Weekly Guild Experience: ${player.weeklyExperience.toLocaleString()}. Guild: "${guild?.name ?? "N/A"}"`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
