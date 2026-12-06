export interface Event {
    readonly type: string;
}

export interface Approach<E extends Event> {
    readonly id: string;
    beforeDispatch?(event: EventDraft<E>, metadata: DispatchMetadata): Decision<E> | Promise<Decision<E>>;
    handleEvent(event: ReadonlyEvent<E>, metadata: DispatchMetadata): HandlingStatus | Promise<HandlingStatus>;
}

type EventDraft<T> = T extends object ? { -readonly [K in keyof T]: EventDraft<T[K]> } : T;
export type ReadonlyEvent<T> = T extends object ? { readonly [K in keyof T]: ReadonlyEvent<T[K]> } : T;
type Decision<E> = { readonly cancel?: string; readonly event?: E } | void;
export type DispatchMetadata = Readonly<{
    cancellation: Readonly<{ approach: string; reason: string }> | null;
}>;
type HandlingStatus = 'processed' | 'skipped';
export type ProcessingStatus = HandlingStatus | 'error';
export type DispatchError = Readonly<{
    approach: string;
    phase: 'beforeDispatch' | 'handleEvent';
    error: unknown;
}>;

export interface DispatchResult<E extends Event> extends DispatchMetadata {
    readonly event: ReadonlyEvent<E>;
    readonly results: Readonly<Partial<Record<string, ProcessingStatus>>>;
    readonly errors: readonly DispatchError[];
}

export function createDispatcher<E extends Event>(approaches: readonly Approach<E>[]): Dispatch<E> {
    const registered = [...approaches];
    if (new Set(registered.map(({ id }) => id)).size !== registered.length) {
        throw new Error('Approach IDs must be unique.');
    }

    return async function dispatch(input) {
        let current = structuredClone(input);
        const errors: DispatchError[] = [];
        const results: Partial<Record<string, ProcessingStatus>> = Object.create(null);
        let cancellation: DispatchMetadata['cancellation'] = null;

        for (const approach of registered) {
            if (!approach.beforeDispatch) continue;

            try {
                const draft = structuredClone(current);
                const decision = await approach.beforeDispatch(draft as EventDraft<E>, Object.freeze({ cancellation }));
                current = structuredClone(decision?.event ?? draft);
                if (decision?.cancel !== undefined && !cancellation) {
                    cancellation = Object.freeze({ approach: approach.id, reason: decision.cancel });
                }
            } catch (error) {
                errors.push({ approach: approach.id, phase: 'beforeDispatch', error });
                cancellation ??= Object.freeze({ approach: approach.id, reason: 'Pre-dispatch check failed' });
            }
        }

        const event = freezeEvent(current);
        const metadata = Object.freeze({ cancellation });
        const outcomes = await Promise.all(registered.map(async (approach) => {
            try {
                return { approach: approach.id, status: await approach.handleEvent(event, metadata) };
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

        return { event, cancellation, results, errors };
    };
}

function freezeEvent<T>(value: T): ReadonlyEvent<T> {
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const child of Object.values(value)) freezeEvent(child);
    }
    return value as ReadonlyEvent<T>;
}

export type Dispatch<E extends Event> = (event: E) => Promise<DispatchResult<E>>;
