import type { ApiFields } from '../../providers.ts';
import { decodeData } from '../../render/helperFunctions.ts';
import { warn } from '../../log.ts';

export default async (profile: ApiFields) => {
    try {
        const output: Record<string, number> = {
            common: 0,
            uncommon: 0,
            rare: 0,
            epic: 0,
            legendary: 0,
            mythic: 0,
            special: 0,
            very: 0,
            recombed: 0,
            enriched: 0,
            total: 0
        };
        const bag = profile?.inventory?.bag_contents?.talisman_bag?.data;
        if (typeof bag === 'string' && bag) {
            const { i: talisman_bag_data } = await decodeData(Buffer.from(bag, 'base64'));

            for (const talisman of talisman_bag_data) {
                if (talisman?.tag?.ExtraAttributes === undefined) {
                    continue;
                }

                output.total = (output.total ?? 0) + 1;
                const rarity = getRarity(talisman.tag.display?.Lore);
                if (rarity && Object.hasOwn(output, rarity)) output[rarity] = (output[rarity] ?? 0) + 1;

                if (talisman.tag.ExtraAttributes?.rarity_upgrades !== undefined) {
                    output.recombed = (output.recombed ?? 0) + 1;
                }

                if (talisman.tag.ExtraAttributes?.talisman_enrichment !== undefined) {
                    output.enriched = (output.enriched ?? 0) + 1;
                }
            }

            return output;
        } else {
            return null;
        }
    } catch (error) {
        warn(error);
        return null;
    }
};

function getRarity(lore?: readonly string[]) {
    let last_index = lore?.at(-1);
    if (!last_index) return;
    last_index = last_index.replace(/\u00A7[0-9A-FK-OR]/gi, '').toLowerCase();
    if (last_index.startsWith('a ')) last_index = last_index.substring(2);
    return last_index.split(/\s+/)[0];
}
