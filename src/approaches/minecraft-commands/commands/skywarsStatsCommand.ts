import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'skywars',
    aliases: ['sw'],
    description: 'Skywars stats of specified user.',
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

            const skywars = player.stats?.skywars;
            if (!skywars) throw new Error("Player has never played SkyWars.");
            const { wins, kills, level, KDRatio, WLRatio } = skywars;

            send(
                `/${channel} [${level}✫] ${player.nickname} | Kills: ${kills} KDR: ${KDRatio} | Wins: ${wins} WLR: ${WLRatio}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
