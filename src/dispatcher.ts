import type { BridgeEvent, Cancellation, DispatchedEvent } from './events.ts';

export interface Approach {
    readonly id: string;
    beforeDispatch?(event: DispatchedEvent): Decision | Promise<Decision>;
    handleEvent(event: DispatchedEvent): HandlingStatus | Promise<HandlingStatus>;
}

type Decision = { readonly cancel: string } | void;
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
        const original = Object.freeze({ ...input });
        const errors: DispatchError[] = [];
        const results: Partial<Record<string, ProcessingStatus>> = Object.create(null);
        let cancellation: Cancellation | null = null;

        for (const approach of registered) {
            if (!approach.beforeDispatch) continue;

            try {
                const decision = await approach.beforeDispatch(Object.freeze({ ...original, cancellation }));
                if (decision && !cancellation) {
                    cancellation = Object.freeze({ approach: approach.id, reason: decision.cancel });
                }
            } catch (error) {
                errors.push({ approach: approach.id, phase: 'beforeDispatch', error });
                cancellation ??= Object.freeze({ approach: approach.id, reason: 'Pre-dispatch check failed' });
            }
        }

        const event = Object.freeze({ ...original, cancellation });
        for (const approach of registered) {
            try {
                results[approach.id] = await approach.handleEvent(event);
            } catch (error) {
                results[approach.id] = 'error';
                errors.push({ approach: approach.id, phase: 'handleEvent', error });
            }
        }

        return { event, results, errors };
    };
}

export type Dispatch = ReturnType<typeof createDispatcher>;
