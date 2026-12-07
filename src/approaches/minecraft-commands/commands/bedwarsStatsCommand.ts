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
        const { getUUID, hypixel } = command.services;
        try {
            const msg = rawArgs.map((arg) => arg.replaceAll('/', ''));
            const modes = ['solo', 'doubles', 'threes', 'fours', '4v4'] as const;

            const mode = modes.find((name) => name === msg[0]) ?? 'overall';
            username = (mode === 'overall' ? msg[0] : msg[1]) || username;

            let uuid = await getUUID(username);

            const player = await hypixel.getPlayer(uuid);
            const bedwars = player.stats?.bedwars;
            if (!bedwars) throw new Error("Missing BedWars stats");

            if (['overall', 'all'].includes(mode)) {
                const { level, finalKills, finalKDRatio, wins, WLRatio, winstreak } = bedwars;
                const { broken, BLRatio } = bedwars.beds;

                send(
                    `/${channel} [${level}✫] ${player.nickname} FK: ${formatNumber(
                        finalKills
                    )} FKDR: ${finalKDRatio} W: ${formatNumber(wins)} WLR: ${WLRatio} BB: ${formatNumber(
                        broken
                    )} BLR: ${BLRatio} WS: ${winstreak}`
                );
            } else if (mode !== undefined) {
                const { level } = bedwars;
                const { finalKills, finalKDRatio, wins, WLRatio, winstreak } = bedwars[mode as Exclude<typeof mode, 'overall'>];
                const { broken, BLRatio } = bedwars[mode as Exclude<typeof mode, 'overall'>].beds;

                send(
                    `/${channel} [${level}✫] ${player.nickname} ${capitalize(mode)} FK: ${formatNumber(
                        finalKills
                    )} FKDR: ${finalKDRatio} Wins: ${formatNumber(wins)} WLR: ${WLRatio} BB: ${formatNumber(
                        broken
                    )} BLR: ${BLRatio} WS: ${winstreak}`
                );
            } else {
                send(`/${channel} Invalid mode. Valid modes: overall, solo, doubles, threes, fours, 4v4`);
            }
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
