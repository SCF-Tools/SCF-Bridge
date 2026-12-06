import type { ChatChannel } from '../events.ts';

const guildChat = /^(Guild|Officer) >\s+(?:\[[^\]\r\n]+\]\s+)?([A-Za-z0-9_]{1,16})(?:\s+\[[^\]\r\n]+\])?:\s+(.+)$/;
const formatCodes = /§[0-9a-fk-or]/gi;

// The bridge connects with the 1.8.9 protocol.
const chatLimit = 100;

export function parseHypixelChat(line: string) {
    const match = guildChat.exec(line.replace(formatCodes, ''));
    if (!match) return;

    const [, scope, author, text] = match;
    if (!author || !text?.trim()) return;

    const channel: ChatChannel = scope === 'Guild' ? 'guild' : 'officer';
    return { channel, author, text: text.trim() };
}

export function formatMinecraftChat(channel: ChatChannel, author: string, text: string) {
    const displayName = clean(author).slice(0, 32).replace(/[\uD800-\uDBFF]$/u, '') || 'Discord';
    const prefix = `${channel === 'guild' ? '/gc' : '/oc'} ${displayName} » `;
    const body = clean(text).slice(0, chatLimit - prefix.length).replace(/[\uD800-\uDBFF]$/u, '');
    return body ? prefix + body : undefined;
}

function clean(value: string) {
    return value.replace(formatCodes, '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/gu, ' ').trim();
}
