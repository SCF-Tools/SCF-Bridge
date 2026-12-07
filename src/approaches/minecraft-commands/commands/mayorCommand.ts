import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'mayor',
    aliases: ['election'],
    description: 'Current SkyBlock mayor and perks, plus the top three election candidates.',
    options: [],

    async run(command: CommandContext) {
        const { channel, send } = command;
        const { hypixel } = command.services;
        try {
            const election = await hypixel.skyblock.getElection();
            if (!election) return send(`/${channel} [ERROR] Failed to fetch the SkyBlock election data.`);

            const { mayor, current } = election;
            const perks = mayor.perks.map((perk) => perk.name).join(', ');
            const mayorSummary = `Mayor ${mayor.name}${perks ? ` (${perks})` : ''}`;
            if (!current?.candidates?.length) {
                return send(`/${channel} ${mayorSummary} | No SkyBlock election is currently running.`);
            }

            const { candidates } = current;
            const totalVotes = candidates.reduce((total, candidate) => total + (candidate.votes ?? 0), 0);
            const standings = [...candidates]
                .sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0))
                .slice(0, 3)
                .map((candidate) => `${candidate.name} ${(totalVotes ? ((candidate.votes ?? 0) / totalVotes) * 100 : 0).toFixed(1)}%`)
                .join(', ');

            send(`/${channel} ${mayorSummary} | Year ${current.year} election: ${standings}`);
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error instanceof Error ? error.message : error}`);
        }
    },
};
