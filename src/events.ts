export type ChatChannel = 'guild' | 'officer';
export type ChatChannels = Readonly<Partial<Record<ChatChannel, string>>>;

interface ChatMessage {
    readonly channel: ChatChannel;
    readonly author: string;
    readonly text: string;
}

export type BridgeEvent =
    | (ChatMessage & { readonly type: 'discord.message'; readonly source: 'discord'; readonly authorId: string })
    | (ChatMessage & { readonly type: 'minecraft.message'; readonly source: 'minecraft' });

export type Cancellation = Readonly<{ approach: string; reason: string }>;
export type DispatchedEvent = BridgeEvent & { readonly cancellation: Cancellation | null };
