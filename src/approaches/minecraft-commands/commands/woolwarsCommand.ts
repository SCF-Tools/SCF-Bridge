import { formatNumber } from "../render/helperFunctions.ts";
import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'woolwars',
    aliases: ['ww'],
    description: 'WoolWars stats of specified user.',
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
        const { getUUID, getRawPlayer } = command.services;
        try {
            username = rawArgs[0] || username;
            let uuid = await getUUID(username);

            const response = await getRawPlayer(uuid);

            if (response.player === null) {
                // eslint-disable-next-line no-throw-literal
                throw 'This player has never joined Hypixel.';
            }

            const woolWars = response?.player?.stats?.WoolGames?.wool_wars?.stats;

            if (woolWars == undefined) {
                // eslint-disable-next-line no-throw-literal
                throw 'This player has never played WoolWars.';
            }

            const { wins = 0, games_played = 0, kills = 0, deaths = 0, blocks_broken = 0, wool_placed = 0 } = woolWars;
            const experience = response.player?.stats?.WoolGames?.progression?.experience ?? 0;
            const level = getWoolWarsStar(experience);

            send(
                `/${channel} [${Math.floor(level)}✫] ${username}: W: ${formatNumber(wins ?? 0)} | WLR: ${(
                    wins / games_played
                ).toFixed(
                    2
                )} | KDR: ${(kills / deaths).toFixed(2)} | BB: ${formatNumber(blocks_broken)} | WP: ${formatNumber(
                    wool_placed
                )} | WPP: ${(wool_placed / games_played).toFixed(2)} | WPG: ${(wool_placed / blocks_broken).toFixed(2)}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};

function getWoolWarsStar(exp: number) {
    const minimalExp = [0, 1e3, 3e3, 6e3, 1e4, 15e3];
    const baseLevel = minimalExp.length;
    const baseExp = minimalExp[minimalExp.length - 1]!;
    if (exp >= baseExp) {
        return (exp - baseExp) / 5e3 + baseLevel;
    }

    const lvl = minimalExp.findIndex((x) => exp < x);
    return lvl + exp / minimalExp[lvl]!;
}
