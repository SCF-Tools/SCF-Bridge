import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMinecraftChat, parseHypixelChat } from '../src/adapters/hypixel-chat.ts';

test('parses guild and officer chat with or without ranks', () => {
    assert.deepEqual(parseHypixelChat('Guild > §a[MVP+] Example [Member]§f: hello: world'), {
        channel: 'guild',
        author: 'Example',
        text: 'hello: world'
    });
    assert.deepEqual(parseHypixelChat('Officer > Example: hello'), {
        channel: 'officer',
        author: 'Example',
        text: 'hello'
    });
});

test('ignores notices, other channels and empty chat', () => {
    assert.equal(parseHypixelChat('Guild > Example joined.'), undefined);
    assert.equal(parseHypixelChat('Party > Example: hello'), undefined);
    assert.equal(parseHypixelChat('Guild > Example:   '), undefined);
});

test('formats chat with fixed commands and one line of user content', () => {
    assert.equal(formatMinecraftChat('guild', 'Example', 'hello\n/op someone'), '/gc Example » hello /op someone');
    assert.equal(formatMinecraftChat('officer', 'Example', 'hello'), '/oc Example » hello');
    assert.equal(formatMinecraftChat('guild', 'Example', '\n\t'), undefined);
});

test('limits the whole Minecraft command without splitting surrogate pairs', () => {
    const prefix = '/gc Example » ';
    const text = 'x'.repeat(99 - prefix.length);
    assert.equal(formatMinecraftChat('guild', 'Example', text + '😊'), prefix + text);
    assert.equal(formatMinecraftChat('guild', 'Example', 'x'.repeat(200))?.length, 100);
});
