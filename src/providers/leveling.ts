import { fetchNeuConstant, refreshSource } from './neu.ts';

interface LevelingData {
    leveling_xp: number[];
    leveling_caps: Record<string, number>;
    runecrafting_xp: number[];
    social: number[];
    catacombs: number[];
    slayer_xp: Record<string, number[]>;
    HOTM: number[];
    HOTF: number[];
}

function isXpTable(value: unknown): value is number[] {
    return Array.isArray(value) && value.length > 0 && value.every((xp) => Number.isFinite(xp) && xp >= 0);
}

export const getLeveling = refreshSource('NEU leveling', async () => {
    const data = await fetchNeuConstant<LevelingData>('leveling');
    const tables = [data.leveling_xp, data.runecrafting_xp, data.social, data.catacombs, data.HOTM, data.HOTF];
    if (!tables.every(isXpTable) || !data.leveling_caps || !data.slayer_xp) {
        throw new Error('Invalid leveling data.');
    }
    return data;
});

export function getSkillXpTable(data: LevelingData, skill: string) {
    switch (skill) {
        case 'social': return data.social;
        case 'runecrafting': return data.runecrafting_xp;
        case 'dungeoneering': return data.catacombs;
        default: return data.leveling_xp;
    }
}

export type { LevelingData };
