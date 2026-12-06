import type { ChatChannel } from '../events.ts';

const guildChat = /^(Guild|Officer) >\s+(?:\[[^\]\r\n]+\]\s+)?([A-Za-z0-9_]{1,16})(?:\s+\[[^\]\r\n]+\])?:\s+(.+)$/;
const formatCodes = /§[0-9a-fk-or]/gi;
const muteNotice = /^(?:You are (?:currently )?muted\b|Your mute will expire in\b)/i;
const banNotice = /^(?:You (?:are|have been) (?:(?:temporarily|permanently) )?banned\b|multiplayer\.disconnect\.banned\b)/i;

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

export function isHypixelMute(line: string) {
    return muteNotice.test(line.replace(formatCodes, '').trimStart());
}

export function hypixelKickRestriction(reason: string) {
    let component: unknown = reason;
    try {
        component = JSON.parse(reason);
    } catch {
        // The server can also use plain text for disconnect reasons.
    }

    const text = chatComponentText(component).replace(formatCodes, '').trimStart();
    if (banNotice.test(text)) return 'ban';
    if (isHypixelMute(text)) return 'mute';
}

function chatComponentText(component: unknown): string {
    if (typeof component === 'string') return component;
    if (Array.isArray(component)) return component.map(chatComponentText).join('');
    if (component && typeof component === 'object') {
        const { text, translate, extra } = component as { text?: unknown; translate?: unknown; extra?: unknown };
        return chatComponentText(text ?? translate) + chatComponentText(extra);
    }
    return '';
}

function clean(value: string) {
    return value.replace(formatCodes, '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/gu, ' ').trim();
}
