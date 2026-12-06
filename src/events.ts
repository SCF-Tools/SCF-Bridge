export type ChatChannel = 'guild' | 'officer';
export type ChatChannels = Readonly<Partial<Record<ChatChannel, string>>>;

export interface ChatEvent {
    readonly type: 'chat.message';
    readonly source: string;
    readonly channel: ChatChannel;
    readonly author: string;
    readonly authorId?: string;
    readonly text: string;
}

export interface ShutdownEvent {
    readonly type: 'SHUTDOWN';
    readonly source: string;
    readonly reason: string;
    readonly flags: Readonly<{ zombie: boolean }>;
}

export interface BridgeEvents {
    'chat.message': ChatEvent;
    SHUTDOWN: ShutdownEvent;
}

export type BridgeEvent = BridgeEvents[keyof BridgeEvents];
