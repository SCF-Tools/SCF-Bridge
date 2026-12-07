import { getSkyWarsStats } from '../hypixel-stats.ts';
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
        const { mojang, hypixel } = command.services;
        try {
            username = rawArgs[0] || username;

            const uuid = (await mojang.getUser(username)).uuid;
            const player = await hypixel.getPlayer(uuid);

            const skywars = getSkyWarsStats(player?.stats?.SkyWars);
            const { wins, kills, level, KDRatio, WLRatio } = skywars;

            send(
                `/${channel} [${level}✫] ${player?.displayname ?? username} | Kills: ${kills} KDR: ${KDRatio} | Wins: ${wins} WLR: ${WLRatio}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
