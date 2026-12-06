import type { BridgeEvent, Cancellation, ChatEvent, DispatchedEvent, ShutdownEvent } from './events.ts';

export interface Approach {
    readonly id: string;
    beforeDispatch?(event: DispatchedEvent): Decision | Promise<Decision>;
    handleEvent(event: DispatchedEvent): HandlingStatus | Promise<HandlingStatus>;
}

type EventEdit = Partial<Pick<ChatEvent, 'author' | 'channel' | 'text'> & Pick<ShutdownEvent, 'reason'>>;
type Decision = { readonly cancel?: string; readonly edit?: EventEdit } | void;
type HandlingStatus = 'processed' | 'skipped';
export type ProcessingStatus = HandlingStatus | 'error';
export type DispatchError = Readonly<{
    approach: string;
    phase: 'beforeDispatch' | 'handleEvent';
    error: unknown;
}>;

export interface DispatchResult {
    readonly event: DispatchedEvent;
    readonly results: Readonly<Partial<Record<string, ProcessingStatus>>>;
    readonly errors: readonly DispatchError[];
}

export function createDispatcher(approaches: readonly Approach[]) {
    const registered = [...approaches];
    if (new Set(registered.map(({ id }) => id)).size !== registered.length) {
        throw new Error('Approach IDs must be unique.');
    }

    return async function dispatch(input: BridgeEvent): Promise<DispatchResult> {
        let current = { ...input };
        if (current.flags) current.flags = Object.freeze({ ...current.flags });
        const errors: DispatchError[] = [];
        const results: Partial<Record<string, ProcessingStatus>> = Object.create(null);
        let cancellation: Cancellation | null = null;

        for (const approach of registered) {
            if (!approach.beforeDispatch) continue;

            try {
                const decision = await approach.beforeDispatch(Object.freeze({ ...current, cancellation }));
                if (decision?.edit) current = editEvent(current, decision.edit);
                if (decision?.cancel !== undefined && !cancellation) {
                    cancellation = Object.freeze({ approach: approach.id, reason: decision.cancel });
                }
            } catch (error) {
                errors.push({ approach: approach.id, phase: 'beforeDispatch', error });
                cancellation ??= Object.freeze({ approach: approach.id, reason: 'Pre-dispatch check failed' });
            }
        }

        const event = Object.freeze({ ...current, cancellation });
        const outcomes = await Promise.all(registered.map(async (approach) => {
            try {
                return { approach: approach.id, status: await approach.handleEvent(event) };
            } catch (error) {
                return { approach: approach.id, status: 'error' as const, error };
            }
        }));
        for (const outcome of outcomes) {
            results[outcome.approach] = outcome.status;
            if ('error' in outcome) {
                errors.push({ approach: outcome.approach, phase: 'handleEvent', error: outcome.error });
            }
        }

        return { event, results, errors };
    };
}

function editEvent(event: BridgeEvent, edit: EventEdit): BridgeEvent {
    if (event.type === 'SHUTDOWN') return { ...event, reason: edit.reason ?? event.reason };

    return {
        ...event,
        author: edit.author ?? event.author,
        channel: edit.channel ?? event.channel,
        text: edit.text ?? event.text
    };
}

export type Dispatch = ReturnType<typeof createDispatcher>;
