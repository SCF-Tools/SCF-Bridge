import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'megawalls',
    aliases: [],
    description: 'View the Megawalls stats of a player',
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
            const { stats } = await hypixel.getPlayer(uuid);
            const megawalls = (stats as { megawalls?: Record<string, number | string> } | undefined)?.megawalls;
            if (!megawalls) throw new Error('Player has never played Mega Walls.');

            const {
                selectedClass = 'None',
                finalKills,
                finalKDRatio,
                wins,
                WLRatio,
                kills,
                KDRatio,
                assists
            } = megawalls;

            send(
                `/${channel} ${username}'s Megawalls: Class: ${
                    selectedClass ?? 'None'
                } | FK: ${finalKills} | FKDR: ${finalKDRatio} | W: ${wins} | WLR: ${WLRatio} | K: ${kills} | KDR: ${KDRatio} | A: ${assists}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
