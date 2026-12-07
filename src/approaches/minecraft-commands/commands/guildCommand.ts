import { capitalize, formatNumber } from "../render/helperFunctions.ts";
import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'guild',
    aliases: [],
    description: 'View information of a guild',
    options: [
        {
            name: 'guild',
            description: 'Guild name',
            required: true
        }
    ],

    async run(command: CommandContext) {
        const { channel, args: rawArgs, send } = command;
        const { hypixel } = command.services;
        try {
            const guildName = rawArgs
                .map((arg) => capitalize(arg))
                .join(' ');

            const guild = await hypixel.getGuild('name', guildName);
            if (!guild) throw 'Guild does not exist.';

            send(
                `/${channel} Guild ${guildName} | Tag: [${guild.tag}] | Members: ${guild.members.length} | Level: ${
                    guild.level
                } | Weekly GEXP: ${formatNumber(guild.totalWeeklyGexp)}`
            );
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
