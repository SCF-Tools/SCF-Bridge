import type { ApiFields } from '../../providers.ts';
import { getLeveling } from '../../../../providers/leveling.ts';
import calcSkill from '../../../../providers/skills.ts';

export const dungeonClasses = ['healer', 'mage', 'berserk', 'archer', 'tank'] as const;

export default async function getDungeons(profile: ApiFields) {
    const dungeons = profile.dungeons;
    const normal = dungeons?.dungeon_types?.catacombs;
    const master = dungeons?.dungeon_types?.master_catacombs;
    if (!normal && !master) return null;

    const data = await getLeveling();
    const classes = dungeonClasses.map((name) => ({
        name,
        ...calcSkill(data, 'dungeoneering', dungeons?.player_classes?.[name]?.experience ?? 0)
    }));

    return {
        classes,
        level: calcSkill(data, 'dungeoneering', normal?.experience ?? 0).levelWithProgress,
        secrets: dungeons?.secrets ?? 0,
        completions: countCompletions(normal?.tier_completions, /^[0-7]$/) +
            countCompletions(master?.tier_completions, /^[1-7]$/)
    };
}

function countCompletions(counts: Record<string, number> | undefined, floors: RegExp) {
    return Object.entries(counts ?? {}).reduce((total, [floor, count]) => floors.test(floor) ? total + count : total, 0);
}
