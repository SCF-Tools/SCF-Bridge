import assert from 'node:assert/strict';
import test from 'node:test';
import { createDispatcher } from '../src/dispatcher.ts';
import type { BridgeEvent } from '../src/events.ts';

const message = {
    type: 'discord.message',
    source: 'discord',
    channel: 'guild',
    authorId: '12345',
    author: 'Player',
    text: 'Hello'
} as const satisfies BridgeEvent;

test('a relay without pre-dispatch hooks reports each handler result', async () => {
    const dispatch = createDispatcher([
        { id: 'discord', handleEvent: () => 'skipped' },
        {
            id: 'minecraft',
            handleEvent: async (event) => {
                assert.deepEqual(event, { ...message, cancellation: null });
                return 'processed' as const;
            }
        }
    ]);

    const result = await dispatch(message);
    assert.deepEqual({ ...result.results }, { discord: 'skipped', minecraft: 'processed' });
    assert.deepEqual(result.errors, []);
});

test('awaits checks and propagates the first cancellation to every handler', async () => {
    const check = Promise.withResolvers<{ cancel: string }>();
    const calls: string[] = [];
    const dispatch = createDispatcher([
        {
            id: 'minecraft',
            handleEvent(event) {
                calls.push('minecraft handler');
                if (event.cancellation) return 'skipped';
                throw new Error('Minecraft must skip a cancelled message.');
            }
        },
        {
            id: 'bridgeLock',
            beforeDispatch() {
                calls.push('BridgeLock hook');
                return check.promise;
            },
            handleEvent: () => 'skipped'
        },
        {
            id: 'observer',
            beforeDispatch(event) {
                assert.equal(event.cancellation?.approach, 'bridgeLock');
                calls.push('observer hook');
                return { cancel: 'another decision' };
            },
            handleEvent(event) {
                assert.deepEqual(event.cancellation, { approach: 'bridgeLock', reason: 'locked' });
                calls.push('observer handler');
                return 'processed';
            }
        }
    ]);

    const pending = dispatch(message);
    assert.deepEqual(calls, ['BridgeLock hook']);
    check.resolve({ cancel: 'locked' });

    const result = await pending;
    assert.deepEqual(calls, ['BridgeLock hook', 'observer hook', 'minecraft handler', 'observer handler']);
    assert.deepEqual({ ...result.results }, { minecraft: 'skipped', bridgeLock: 'skipped', observer: 'processed' });
    assert.equal(result.event.cancellation?.reason, 'locked');
    assert.deepEqual(result.errors, []);
});

test('attributes hook and handler errors and continues processing', async () => {
    const policyError = new Error('Check unavailable');
    const handlerError = new Error('Send failed');
    const result = await createDispatcher([
        {
            id: 'policy',
            beforeDispatch: async () => { throw policyError; },
            handleEvent: () => 'skipped'
        },
        {
            id: 'broken',
            handleEvent: () => { throw handlerError; }
        },
        {
            id: 'observer',
            handleEvent: (event) => event.cancellation ? 'processed' : 'skipped'
        }
    ])(message);

    assert.deepEqual(result.event.cancellation, { approach: 'policy', reason: 'Pre-dispatch check failed' });
    assert.deepEqual({ ...result.results }, { policy: 'skipped', broken: 'error', observer: 'processed' });
    assert.deepEqual(result.errors, [
        { approach: 'policy', phase: 'beforeDispatch', error: policyError },
        { approach: 'broken', phase: 'handleEvent', error: handlerError }
    ]);
});

test('dispatches independently and rejects duplicate approach IDs', async () => {
    const policy = {
        id: 'policy',
        beforeDispatch: (event: BridgeEvent) => event.channel === 'officer' ? { cancel: 'Officer only' } : undefined,
        handleEvent: () => 'skipped' as const
    };
    assert.throws(() => createDispatcher([policy, policy]), /unique/);
    const dispatch = createDispatcher([policy]);
    const [officer, guild] = await Promise.all([
        dispatch({ ...message, channel: 'officer' }),
        dispatch(message)
    ]);
    assert.ok(officer.event.cancellation);
    assert.equal(guild.event.cancellation, null);
});
