export type ChatChannel = 'guild' | 'officer';
export type ChatChannels = Readonly<Partial<Record<ChatChannel, string>>>;

interface ChatMessage {
    readonly flags?: Readonly<Record<string, never>>;
    readonly channel: ChatChannel;
    readonly author: string;
    readonly text: string;
}

export type ChatEvent =
    | (ChatMessage & { readonly type: 'discord.message'; readonly source: 'discord'; readonly authorId: string })
    | (ChatMessage & { readonly type: 'minecraft.message'; readonly source: 'minecraft' });

export interface ShutdownEvent {
    readonly type: 'SHUTDOWN';
    readonly source: string;
    readonly reason: string;
    readonly flags: Readonly<{ zombie: boolean }>;
}

export type BridgeEvent = ChatEvent | ShutdownEvent;

export type Cancellation = Readonly<{ approach: string; reason: string }>;
export type DispatchedEvent = BridgeEvent & { readonly cancellation: Cancellation | null };
