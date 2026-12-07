import { warn } from '../log.ts';
import axios from "axios";
import type { CommandContext } from "../command.ts";

export default {
    name: '8ball',
    aliases: ['8b'],
    description: 'Ask an 8ball a question.',
    options: [
        {
            name: 'question',
            description: 'The question you want to ask the 8ball',
            required: true
        }
    ],

    async run(command: CommandContext) {
        const { channel, args: rawArgs, send } = command;
        try {
            if (rawArgs.length === 0) {
                // eslint-disable-next-line no-throw-literal
                throw 'You must provide a question.';
            }

            const { data } = await axios.get("https://www.eightballapi.com/api", { timeout: 15_000 });

            send(`/${channel} ${data.reading}`);
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
