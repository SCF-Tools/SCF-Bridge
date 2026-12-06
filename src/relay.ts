import { createDispatcher } from './dispatcher.ts';
import type { Approach, Dispatch, DispatchResult } from './dispatcher.ts';
import type { BridgeEvent, ShutdownEvent } from './events.ts';

export interface ManagedApproach extends Approach {
    start?(dispatch: Dispatch): void | Promise<void>;
    stop?(): void | Promise<void>;
}

type ApproachFactories = Readonly<Record<string, () => ManagedApproach>>;

export class Relay {
    private readonly factories: ApproachFactories;
    private readonly active = new Map<string, ManagedApproach>();
    private readonly onShutdown: (event: ShutdownEvent) => void;
    private dispatcher = createDispatcher([]);
    private pending = Promise.resolve();
    private terminated = false;

    constructor(factories: ApproachFactories, onShutdown: (event: ShutdownEvent) => void) {
        this.factories = { ...factories };
        this.onShutdown = onShutdown;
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

    stop() {
        return this.enqueue(() => this.stopAll());
    }

    async dispatch(input: BridgeEvent): Promise<DispatchResult> {
        const source = this.active.get(input.source);
        const result = await this.dispatcher(input);
        for (const { approach, phase, error } of result.errors) {
            console.error(`[${approach}] ${phase} failed for ${input.type}`, error);
        }

        const event = result.event;
        if (event.type === 'SHUTDOWN' && !event.cancellation) {
            // Schedule lifecycle work after dispatch so emitters can receive their result during startup.
            this.enqueue(async () => {
                if (this.terminated || this.active.get(event.source) !== source) return;
                console.warn(`[${event.source}] Shutdown: ${event.reason}`);
                if (event.flags.zombie) {
                    await this.stopApproaches([event.source]);
                    return;
                }
                try {
                    await this.stopAll();
                } finally {
                    this.onShutdown(event);
                }
            }).catch((error: unknown) => console.error('Relay shutdown failed', error));
        }
        return result;
    }

    private enqueue(operation: () => Promise<void>) {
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
                return this.dispatch(event);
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
        const approaches: ManagedApproach[] = [];
        for (const id of Object.keys(this.factories)) {
            const approach = this.active.get(id);
            if (approach) approaches.push(approach);
        }
        this.dispatcher = createDispatcher(approaches);
    }

    private async stopAll() {
        this.terminated = true;
        await this.stopApproaches([...this.active.keys()]);
    }
}
