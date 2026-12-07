import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'UHC',
    aliases: ['uhc'],
    description: 'UHC Stats of specified user.',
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
        try {
            username = rawArgs[0] || username;

            let uuid = await getUUID(username);
            const player = await hypixel.getPlayer(uuid);

            const uhc = player.stats?.uhc;
            if (!uhc) throw new Error("Player has never played UHC.");
            const { starLevel, KDRatio, wins, headsEaten } = uhc;

            send(
                `/${channel} [${starLevel}✫] ${player.nickname} | KDR: ${KDRatio} | W: ${wins} | Heads: ${headsEaten}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
