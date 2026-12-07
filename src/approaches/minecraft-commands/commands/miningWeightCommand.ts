import axios from "axios";
import type { CommandContext } from "../command.ts";

export default {
    name: 'mweight',
    aliases: ['mw', 'miningweight'],
    description: 'Sends your mining weight',
    options: [
        {
            name: 'username',
            description: 'Minecraft username',
            required: false
        }
    ],

    async run(command: CommandContext) {
        const { channel, args: rawArgs, send } = command;
        let { username } = command;
        try {
            let passed_username = rawArgs[0];
            username = passed_username || username;

            try {
                let response = await axios.get(`https://ninjune.dev/api/coleweight?username=${encodeURIComponent(username)}`, {
                    timeout: 5000
                });

                if (!response.data.name){
                    send(`/${channel} [ERROR] Player not found.`);
                    return;
                }

                let rank = response.data.rank;
                let top = response.data.percentile;
                let cw = response.data.coleweight;

                send(`/${channel} ${username}'s Coleweight: ${cw} Top(%): ${top}% Rank: ${rank}`);
            }
            catch (error){
                send(`/${channel} [ERROR] Failed to fetch your mining weight.`);
            }

        } catch (error) {
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
