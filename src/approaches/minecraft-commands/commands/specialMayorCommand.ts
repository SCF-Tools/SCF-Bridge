import { getElection, getSkyblockYear } from "../data/functions/getElection.ts";
import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

const SPECIAL_MAYORS = ['Derpy', 'Jerry', 'Scorpius'];

function getSpecialMayor(year: number) {
    const schedule: Record<number, string> = { 8: 'Derpy', 16: 'Jerry', 0: 'Scorpius' };
    return schedule[year % 24] ?? null;
}

export default {
    name: 'specialmayor',
    aliases: ['specmayor', 'special'],
    description: 'Years until the next special mayor election, and who it is expected to be.',
    options: [],

    async run(command: CommandContext) {
        const { channel, send } = command;
        const { hypixelRequest } = command.services;
        try {
            const election = await getElection(hypixelRequest).catch(() => null);
            const year = election?.current?.year ?? getSkyblockYear();

            const yearsUntil = (8 - (year % 8)) % 8;
            const specialYear = year + yearsUntil;
            const expected = getSpecialMayor(specialYear);

            if (yearsUntil === 0) {
                const running = election?.current?.candidates?.find((candidate) =>
                    SPECIAL_MAYORS.includes(candidate.name)
                );
                return send(
                    `/${channel} Year ${year} is a special election! ${running?.name ?? expected} is running.`
                );
            }

            send(
                `/${channel} Next special election is in ${yearsUntil} year${yearsUntil === 1 ? '' : 's'} (Year ${specialYear}). Expected: ${expected}.`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error instanceof Error ? error.message : error}`);
        }
    },
};
