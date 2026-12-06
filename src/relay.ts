import { createDispatcher } from './dispatcher.ts';
import type { Approach, Dispatch, DispatchResult, Event } from './dispatcher.ts';

export interface ManagedApproach<E extends Event> extends Approach<E> {
    start?(dispatch: Dispatch<E>): void | Promise<void>;
    stop?(): void | Promise<void>;
}

type ApproachFactories<E extends Event> = Readonly<Record<string, () => ManagedApproach<E>>>;
type AfterDispatch<E extends Event> = (
    result: DispatchResult<E>,
    stop: (id?: string) => Promise<boolean>
) => void | Promise<void>;

export class Relay<E extends Event> {
    private readonly factories: ApproachFactories<E>;
    private readonly active = new Map<string, ManagedApproach<E>>();
    private readonly afterDispatch?: AfterDispatch<E>;
    private dispatcher = createDispatcher<E>([]);
    private pending = Promise.resolve<unknown>(undefined);
    private terminated = false;

    constructor(factories: ApproachFactories<E>, afterDispatch?: AfterDispatch<E>) {
        this.factories = { ...factories };
        this.afterDispatch = afterDispatch;
    }

    start() {
        return this.enqueue(() => this.startAll());
    }

    restart(id?: string) {
        return this.enqueue(async () => {
            if (this.terminated) throw new Error('The relay has stopped.');
            if (id !== undefined) {
                if (!Object.hasOwn(this.factories, id)) throw new Error(`Unknown approach: ${id}`);
                await this.stopApproaches([id]);
                await this.startApproach(id);
            } else {
                await this.stopApproaches([...this.active.keys()]);
                await this.startAll();
            }
        });
    }

    stop(id?: string) {
        return this.enqueue(() => this.stopTarget(id));
    }

    dispatch(input: E): Promise<DispatchResult<E>> {
        return this.emit(input);
    }

    private async emit(input: E, origin?: ManagedApproach<E>): Promise<DispatchResult<E>> {
        const result = await this.dispatcher(input);
        for (const { approach, phase, error } of result.errors) {
            console.error(`[${approach}] ${phase} failed for ${input.type}`, error);
        }

        if (this.afterDispatch) {
            void Promise.resolve().then(() => this.afterDispatch?.(result, (id) => this.enqueue(async () => {
                if (this.terminated || (origin && this.active.get(origin.id) !== origin)) return false;
                await this.stopTarget(id);
                return true;
            }))).catch((error: unknown) => console.error(`After-dispatch work failed for ${input.type}`, error));
        }
        return result;
    }

    private enqueue<T>(operation: () => Promise<T>) {
        const next = this.pending.then(operation);
        this.pending = next.catch(() => {});
        return next;
    }

    private async startAll() {
        if (this.terminated) throw new Error('The relay has stopped.');
        try {
            for (const id of Object.keys(this.factories)) {
                if (!this.active.has(id)) await this.startApproach(id);
            }
        } catch (error) {
            try {
                await this.stopApproaches([...this.active.keys()]);
            } catch (cleanupError) {
                throw new AggregateError([error, cleanupError], 'Relay startup and cleanup failed.');
            }
            throw error;
        }
    }

    private async startApproach(id: string) {
        const factory = this.factories[id];
        if (!factory) throw new Error(`Unknown approach: ${id}`);
        const approach = factory();
        if (approach.id !== id) throw new Error(`Expected approach ${id}, received ${approach.id}.`);

        this.active.set(id, approach);
        this.refreshDispatcher();
        try {
            await approach.start?.((event) => {
                if (this.active.get(id) !== approach) return Promise.reject(new Error(`Approach ${id} has stopped.`));
                return this.emit(event, approach);
            });
        } catch (error) {
            try {
                await this.stopApproaches([id]);
            } catch (cleanupError) {
                throw new AggregateError([error, cleanupError], `Approach ${id} startup and cleanup failed.`);
            }
            throw error;
        }
    }

    private async stopApproaches(ids: readonly string[]) {
        const stopping = ids.map((id) => {
            const approach = this.active.get(id);
            this.active.delete(id);
            return approach;
        });
        this.refreshDispatcher();
        const outcomes = await Promise.allSettled(stopping.map(async (approach) => approach?.stop?.()));
        const errors = outcomes.flatMap((outcome) => outcome.status === 'rejected' ? [outcome.reason] : []);
        if (errors.length) throw new AggregateError(errors, `Could not stop approaches: ${ids.join(', ')}.`);
    }

    private refreshDispatcher() {
        const approaches: ManagedApproach<E>[] = [];
        for (const id of Object.keys(this.factories)) {
            const approach = this.active.get(id);
            if (approach) approaches.push(approach);
        }
        this.dispatcher = createDispatcher(approaches);
    }

    private async stopTarget(id?: string) {
        if (id !== undefined) {
            if (!Object.hasOwn(this.factories, id)) throw new Error(`Unknown approach: ${id}`);
            await this.stopApproaches([id]);
            return;
        }
        this.terminated = true;
        await this.stopApproaches([...this.active.keys()]);
    }
}
