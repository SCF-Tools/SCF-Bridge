const YEAR_ZERO = 1560275700000;
const YEAR_MS = 12 * 31 * 24 * 50_000;

import type { ApiFields, HypixelRequest } from '../../providers.ts';

interface Election {
    mayor: { name: string; perks: { name: string }[]; minister?: { name: string; perk?: { name: string } } };
    current?: { year: number; candidates?: { name: string; votes?: number }[] };
}

const caches = new WeakMap<HypixelRequest, { data: Election; fetched: number }>();

async function getElection(hypixelRequest: HypixelRequest) {
    const cache = caches.get(hypixelRequest);
    if (cache && cache.fetched + 300_000 > Date.now()) {
        return cache.data;
    }

    let data: ApiFields;
    try {
        data = await hypixelRequest('resources/skyblock/election');
    } catch {
        return null;
    }
    if (!data?.success || !data.mayor) return null;

    const election: Election = { mayor: data.mayor, current: data.current };
    caches.set(hypixelRequest, { data: election, fetched: Date.now() });
    return election;
}

function getSkyblockYear(time = Date.now()) {
    return Math.floor((time - YEAR_ZERO) / YEAR_MS) + 1;
}

export { getElection, getSkyblockYear };
