import { randomInt } from "node:crypto";
import type { CommandContext } from "../command.ts";

export default {
    name: 'coinflip',
    aliases: ['cf', 'coin', 'flip'],
    description: 'Flips a coin.',
    options: [],

    async run(command: CommandContext) {
        const { channel, send } = command;
        let { username } = command;
        const result = randomInt(2) === 0 ? 'Heads' : 'Tails';
        send(`/${channel} ${username} flipped a coin: ${result}!`);
    },
};
