import { getUHCStats } from '../hypixel-stats.ts';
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
        const { mojang, hypixel } = command.services;
        try {
            username = rawArgs[0] || username;

            const uuid = (await mojang.getUser(username)).uuid;
            const player = await hypixel.getPlayer(uuid);

            const uhc = getUHCStats(player?.stats?.UHC);
            const { starLevel, KDRatio, wins, headsEaten } = uhc;

            send(
                `/${channel} [${starLevel}✫] ${player?.displayname ?? username} | KDR: ${KDRatio} | W: ${wins} | Heads: ${headsEaten}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
