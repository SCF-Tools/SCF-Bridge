import getTalismans from "../data/stats/talismans.ts";
import { formatUsername } from "../render/helperFunctions.ts";
import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'accessories',
    aliases: ['acc', 'talismans', 'talisman', 'mp'],
    description: 'Accessories of specified user.',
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

            const talismans = await getTalismans(data.profile);
            let highest_mp = data.profile?.accessory_bag_storage?.highest_magical_power ?? 0;

            const rarities = Object.entries(talismans ?? {})
                .map(([key, count]) => {
                    if (['recombed', 'enriched', 'total'].includes(key)) return;

                    return [`${count}${key.charAt(0).toUpperCase()}`];
                })
                .filter((x) => x)
                .join(', ');

            send(
                `/${channel} ${username}'s Accessories: ${talismans?.total ?? 0} (${rarities}), Recombed: ${
                    talismans?.recombed ?? 0
                }, Enriched: ${talismans?.enriched ?? 0} | Highest MP: ${highest_mp}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
