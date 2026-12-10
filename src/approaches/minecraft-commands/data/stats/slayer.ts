import type { ApiFields } from '../../providers.ts';
import { getLeveling } from '../../../../providers/leveling.ts';

export default async function getSlayerStats(profile: ApiFields) {
    const { slayer_xp } = await getLeveling();

    function getSlayer(name: string) {
        const stats: Record<string, number> = profile.slayer?.slayer_bosses?.[name] ?? {};
        const xp = stats.xp ?? 0;
        const level = (slayer_xp[name] ?? []).filter((required) => xp >= required).length;
        return { xp, level };
    }

    return {
        zombie: getSlayer('zombie'),
        spider: getSlayer('spider'),
        wolf: getSlayer('wolf'),
        enderman: getSlayer('enderman'),
        blaze: getSlayer('blaze'),
        vampire: getSlayer('vampire')
    };
}
