import { formatUsername } from "../render/helperFunctions.ts";
import { renderLore } from "../render/renderItem.ts";
import { warn } from "../log.ts";
import { CROP_IDS_MAP } from "../data/constants/garden.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'medals',
    aliases: ['jacob', 'jacobs', 'farming'],
    description: "Shows player's Jacob's Contest stats.",
    options: [
        {
            name: 'username',
            description: 'Minecraft username',
            required: false
        }
    ],

    getCropMedals(crop_id: string, crop_name: string, unique_brackets: Record<string, string[]>, personal_bests: Record<string, number | string>) {
        let color = '§8';
        let brackets = '§c○§f○§6○§3○§b○';
        let personal_best: number | string = 'N/A';
        let gold = 0;

        let bronzes = unique_brackets?.bronze ?? [];
        let silvers = unique_brackets?.silver ?? [];
        let golds = unique_brackets?.gold ?? [];
        let platinums = unique_brackets?.platinum ?? [];
        let diamonds = unique_brackets?.diamond ?? [];

        // BRONZE BRACKET CHECK
        if (bronzes.includes(crop_id)) {
            color = '§c';
            brackets = '§c●§f○§6○§3○§b○';
        }

        // SILVER BRACKET CHECK
        if (silvers.includes(crop_id)) {
            color = '§f';
            brackets = '§c●§f●§6○§3○§b○';
        }

        // GOLD BRACKET CHECK
        if (golds.includes(crop_id)) {
            color = '§6';
            brackets = '§c●§f●§6●§3○§b○';
            gold = 1;
        }

        // PLATINUM BRACKET CHECK
        if (platinums.includes(crop_id)) {
            color = '§3';
            brackets = '§c●§f●§6●§3●§b○';
            gold = 1;
        }

        // DIAMOND BRACKET CHECK
        if (diamonds.includes(crop_id)) {
            color = '§b';
            brackets = '§c●§f●§6●§3●§b●';
            gold = 1;
        }

        personal_best = personal_bests?.[crop_id] ?? 'N/A';

        let response = {
            display: `§7${color}${crop_name}§7: ${brackets} §7(Best: ${personal_best})§7`,
            gold: gold
        };
        return response;
    },

    async run(command: CommandContext) {
        const { channel, args: rawArgs, send, replyWithImages } = command;
        let { username } = command;
        const { hypixel } = command.services;
        try {
            username = rawArgs[0] || username;

            const data = await hypixel.skyblock.getLatest(username);

            username = formatUsername(username, data.profileData?.game_mode);

            let jacob_data = data?.profile?.jacobs_contest;
            if (jacob_data == undefined) {
                throw "Player hasn't participated in any Jacob's Contests.";
            }

            let Name = `§6${username}'s Jacob's Contests:`;
            let Lore = [];

            let medals_inv = jacob_data?.medals_inv ?? {};
            let unique_brackets = jacob_data?.unique_brackets ?? {};
            let contests = jacob_data?.contests ?? {};
            let personal_bests = jacob_data?.personal_bests ?? {};
            let golds = 0;

            const crops = Object.entries({
                WHEAT: 'Wheat',
                CARROT_ITEM: 'Carrot',
                POTATO_ITEM: 'Potato',
                PUMPKIN: 'Pumpkin',
                MELON: 'Melon',
                MUSHROOM_COLLECTION: 'Mushroom',
                CACTUS: 'Cactus',
                SUGAR_CANE: 'Sugar Cane',
                NETHER_STALK: 'Nether Wart',
                'INK_SACK:3': 'Cocoa Beans',
                [CROP_IDS_MAP.SUNFLOWER]: 'Sunflower',
                [CROP_IDS_MAP.MOONFLOWER]: 'Moonflower',
                [CROP_IDS_MAP.WILD_ROSE]: 'Wild Rose'
            });

            for (const [cropId, cropName] of crops) {
                const cropMedals = this.getCropMedals(cropId, cropName, unique_brackets, personal_bests);
                golds += cropMedals.gold;

                Lore.push(cropMedals.display);
            }

            Lore.push(`§f`);

            Lore.unshift(`§f`);
            Lore.unshift(
                `§7Medals inventory: §c${medals_inv.bronze ?? 0}§7 | §f${medals_inv.silver ?? 0}§7 | §6${medals_inv.gold ?? 0}§7.`
            );
            Lore.unshift(`§f`);
            Lore.unshift(`§7Unique golds: §6${golds}§7/${crops.length}.`);
            Lore.unshift(`§7Participated in §6${Object.entries(contests).length}§7 contests.`);
            Lore.unshift(`§f`);

            const renderedItem = await renderLore(Name, Lore);

            await replyWithImages(`${username} has ${golds}/${crops.length} unique GOLD medals and participated in ${Object.keys(contests).length} contests`, [renderedItem]);
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
