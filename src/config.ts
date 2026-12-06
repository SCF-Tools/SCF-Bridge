import type { ChatChannels } from './events.ts';

export function loadConfig(env = process.env) {
    function required(name: string) {
        const value = env[name]?.trim();
        if (!value) throw new Error(`Missing ${name}.`);
        return value;
    }

    function discordId(name: string, value: string) {
        if (!/^\d{17,20}$/.test(value)) throw new Error(`Invalid Discord ID in ${name}.`);
        return value;
    }

    const guild = discordId('discord_channel_guild', required('discord_channel_guild'));
    const officer = env.discord_channel_officer?.trim();
    const channels: ChatChannels = officer ? { guild, officer: discordId('discord_channel_officer', officer) } : { guild };
    if (guild === channels.officer) throw new Error('Guild and officer channels must be different.');

    return {
        discord: {
            token: required('discord_token'),
            guildId: discordId('discord_server', required('discord_server')),
            channels
        },
        minecraft: {
            username: required('minecraft_username'),
            profilesFolder: env.minecraft_auth_cache?.trim() || 'auth-cache'
        }
    };
}
