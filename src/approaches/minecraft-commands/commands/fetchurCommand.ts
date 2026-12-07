import { getFetchur } from "../data/functions/getFetchur.ts";
import type { CommandContext } from "../command.ts";
import { warn } from "../log.ts";

export default {
    name: 'fetchur',
    aliases: [],
    description: 'Information about an item for Fetchur.',
    options: [],

    async run(command: CommandContext) {
        const { channel, send } = command;
        try {
            const { text, description } = getFetchur();

            send(`/${channel} Fetchur Requests: ${text} | Description: ${description}`);
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error || 'Something went wrong..'}`);
        }
    },
};
