import type { Command } from '../../../discord-command/command.ts';

export const credits: Command = {
    name: 'credits',
    description: 'Shows the contributions to the code.',
    run({ success }) {
        const description = [
            '**Developers**',
            'Artem (<@476365125922586635>)',
            'Rubiclex (<@199351956320419840>)',
            'Minemort (<@895488539775598603>)',
            '',
            '**Used Projects**',
            "Implements parts of [DuckySoLucky's Bridge](https://github.com/duckysolucky/hypixel-discord-chat-bridge)",
            'Uses [SCF API](https://github.com/SCF-Tools/SCF-API-Client)'
        ].join('\n');
        return success('Credits', description);
    }
};
