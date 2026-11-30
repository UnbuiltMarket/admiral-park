import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { Script } from 'node:vm';
import { compileTS, ts } from '../scripts/tooling.mjs';

const path = '../src/framer/homepage-draft-3/HERO_video_no_fullscreen.tsx';
const source = await readFile(new URL(path, import.meta.url), 'utf8');
const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const functions = ['sequenceClamp', 'createSequenceFrames'].map(name => {
    const fn = file.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
    assert.ok(fn, 'test the actual homepage ' + name);
    return fn.getText(file);
});
const script = new Script(compileTS(functions.join('\n'), 'sequence-frames.ts') + '\ncreateSequenceFrames');

function fixture(t, { native, stalledImage = false } = {}) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const fetched = [], revoked = [], images = [];
    const create = script.runInNewContext({
        AbortController, setTimeout, clearTimeout, createImageBitmap: native,
        fetch: async (url, { cache }) => {
            fetched.push([url, cache]);
            return { ok: true, blob: async () => ({ size: 100, url }) };
        },
        URL: {
            createObjectURL: blob => 'blob:' + blob.url,
            revokeObjectURL: url => revoked.push(url),
        },
        Image: class {
            src = '';
            naturalWidth = 960;
            naturalHeight = 505;
            decode() {
                images.push(this);
                return stalledImage ? new Promise(() => {}) : Promise.resolve();
            }
        },
    });
    const frames = create(['frame0', 'frame1', 'frame2'], 960, 3, () => {});
    t.after(() => frames.destroy());
    return {
        frames, fetched, revoked, images,
        fixImages() { stalledImage = false; },
        async tick(ms) {
            t.mock.timers.tick(ms);
            await setImmediate();
        },
    };
}

test('stalled native sequence decodes release their slots to HTML images and close late bitmaps', async t => {
    const finish = [], closed = [];
    const f = fixture(t, {
        native: blob => new Promise(resolve => finish.push(() => resolve({
            width: 960, height: 505, close: () => closed.push(blob.url),
        }))),
    });
    f.frames.request(0, 1, true);
    await setImmediate();
    assert.equal(finish.length, 2);
    assert.equal(f.frames.counts().decoded, 0);
    await f.tick(3000);
    assert.equal(f.frames.get(0).width, 960);
    f.frames.request(1, 1, false, true);
    await setImmediate();
    assert.equal(f.frames.get(1).width, 960);
    assert.equal(finish.length, 2, 'later frames use the working HTML decoder');
    finish.forEach(resolve => resolve());
    await setImmediate();
    assert.equal(closed.length, 2);
});

test('a stalled HTML decode clears the image and allows an explicit fresh retry', async t => {
    const f = fixture(t, { stalledImage: true });
    f.frames.request(0, 1, false, true);
    await setImmediate();
    await f.tick(12000);
    assert.equal(f.frames.failed(0), true);
    assert.equal(f.images[0].src, '');
    assert.deepEqual(f.revoked, ['blob:frame0']);
    f.fixImages();
    f.frames.retry();
    await setImmediate();
    assert.equal(f.frames.failed(0), false);
    assert.equal(f.frames.get(0).width, 960);
    assert.deepEqual(f.fetched, [['frame0', 'force-cache'], ['frame0', 'reload']]);
});

test('destroy cancels an HTML decode without waiting for its timeout', async t => {
    const f = fixture(t, { stalledImage: true });
    f.frames.request(2, 1, false, true);
    await setImmediate();
    f.frames.destroy();
    await setImmediate();
    assert.equal(f.images[0].src, '');
    assert.deepEqual(f.revoked, ['blob:frame2']);
    assert.equal(f.frames.get(2), undefined);
});
