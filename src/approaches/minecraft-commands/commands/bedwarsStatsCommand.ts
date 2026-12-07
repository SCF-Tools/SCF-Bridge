import { getBedWarsStats } from '../hypixel-stats.ts';
import { capitalize, formatNumber } from "../render/helperFunctions.ts";
import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'bedwars',
    aliases: ['bw', 'bws'],
    description: 'BedWars stats of specified user.',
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
            const msg = rawArgs.map((arg) => arg.replaceAll('/', ''));
            const modes = ['solo', 'doubles', 'threes', 'fours', '4v4'] as const;

            const mode = modes.find((name) => name === msg[0]) ?? 'overall';
            username = (mode === 'overall' ? msg[0] : msg[1]) || username;

            const uuid = (await mojang.getUser(username)).uuid;

            const player = await hypixel.getPlayer(uuid);
            const { level, finalKills, finalKDRatio, wins, WLRatio, winstreak, broken, BLRatio } =
                getBedWarsStats(player?.stats?.Bedwars, mode);
            const modeLabel = mode === 'overall' ? '' : ` ${capitalize(mode)}`;
            const winsLabel = mode === 'overall' ? 'W' : 'Wins';
            send(
                `/${channel} [${level}✫] ${player?.displayname ?? username}${modeLabel} FK: ${formatNumber(
                    finalKills
                )} FKDR: ${finalKDRatio} ${winsLabel}: ${formatNumber(wins)} WLR: ${WLRatio} BB: ${formatNumber(
                    broken
                )} BLR: ${BLRatio} WS: ${winstreak}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
