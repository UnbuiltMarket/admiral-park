import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setImmediate } from 'node:timers/promises';
import { Script } from 'node:vm';
import { compileTS } from '../scripts/tooling.mjs';

const source = await readFile(new URL('../src/framer/homepage-draft-3/HERO_video_no_fullscreen.tsx', import.meta.url), 'utf8');
const engine = source.slice(source.indexOf('const orbitClamp ='), source.indexOf('interface OrbitMaskRect'));
const script = new Script(compileTS(engine, 'orbit-engine.ts') + '\ncreateOrbitPlayer');

function fixture(t, { blocked, corrupt, hangingBitmap = false, unreadableCanvas = false, desktopPointer = false,
    observeViewport = false } = {}) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const root = new EventTarget(), attributes = new Set(), contextOptions = [];
    const poster = Object.assign(new EventTarget(), {
        src: '', complete: true, naturalWidth: 960, removeAttribute() { this.src = '' },
    });
    const scene = {children: [], dataset: {}, replaceChildren(...images) { this.children = images }};
    Object.assign(root, {
        dataset: {}, clientWidth: 720, clientHeight: 380,
        querySelector: selector => selector === '[data-orbit-dom-scene]' ? scene : poster,
        setAttribute: key => attributes.add(key), removeAttribute: key => attributes.delete(key),
        getBoundingClientRect: () => ({ left: 0, top: 0, right: 720, bottom: 380, width: 720, height: 380 }),
    });
    const canvas = () => Object.assign(new EventTarget(), {
        style: {}, dataset: {}, hasAttribute: () => false, setAttribute() {}, removeAttribute() {}, remove() {},
        width: 720, height: 380, getBoundingClientRect: root.getBoundingClientRect,
        getContext: (_kind, options) => {
            contextOptions.push(options);
            return { drawImage() {}, fillRect() {}, getImageData() {
                if (unreadableCanvas && !options?.willReadFrequently) throw Error('InvalidStateError');
                return { data: [19, 87, 155, 255] };
            } };
        },
    });
    const win = Object.assign(new EventTarget(), { devicePixelRatio: 1 });
    const doc = Object.assign(new EventTarget(), { createElement: canvas, elementsFromPoint: () => [], hidden: false });
    const callbacks = new Map(), held = [], lateClosed = [], fetches = [];
    let time = 0, id = 0, triedBitmaps = 0, htmlDecodes = 0;
    let observer, lastIntersection;
    class ViewportObserver {
        constructor(callback, { threshold = 0 } = {}) {
            this.callback = callback;
            this.thresholds = Array.isArray(threshold) ? threshold : [threshold];
        }
        observe(target) { assert.equal(target, root); observer = this; }
        disconnect() {}
    }
    const release = () => {
        blocked = undefined;
        corrupt = undefined;
        hangingBitmap = false;
        for (const resolve of held.splice(0)) resolve();
    };
    const createPlayer = script.runInNewContext({
        window: win, document: doc, AbortController, Event, Element: EventTarget, setTimeout, clearTimeout,
        IntersectionObserver: observeViewport ? ViewportObserver : undefined,
        performance: { now: () => time },
        requestAnimationFrame: cb => { callbacks.set(++id, cb); return id; },
        cancelAnimationFrame: key => callbacks.delete(key),
        fetch: async (url, opts) => {
            const index = Number(url);
            fetches.push([index, opts.cache]);
            return { ok: true, blob: async () => ({ index, corrupt: index === corrupt, size: 50 }) };
        },
        createImageBitmap: async blob => {
            triedBitmaps++;
            if (blob.index === blocked || hangingBitmap) await new Promise(resolve => held.push(resolve));
            if (blob.corrupt || blob.index === corrupt) throw Error('Invalid image');
            return { width: 960, height: 505, close: () => lateClosed.push(blob.index) };
        },
        Image: class { naturalWidth = 960; naturalHeight = 505; style = {}; removeAttribute() { this.src = '' } async decode() {
            htmlDecodes++;
            if (this.src === 'blob:invalid') throw Error('Invalid image');
        } },
        URL: { createObjectURL: blob => blob.corrupt || blob.index === corrupt ? 'blob:invalid' : 'blob:test', revokeObjectURL() {} },
    });
    const surface = canvas();
    const player = createPlayer({ root, canvas: surface, urls: Array.from({ length: 120 }, (_, i) => String(i)),
        bufferCheckpoints: 1, decodeWidth: 960, inspectionWidth: 960, snapDuration: 1.2,
        continuousWheelBounds: desktopPointer ? root.getBoundingClientRect : undefined });
    t.after(() => { release(); player.destroy(); });
    return {
        player, release, fetches, lateClosed, surface, root, attributes, poster, scene, contextOptions,
        failHeld(index) {
            corrupt = index;
            blocked = undefined;
            for (const resolve of held.splice(0)) resolve();
        },
        setHidden(hidden) {
            doc.hidden = hidden;
            doc.dispatchEvent(new Event('visibilitychange'));
        },
        sendViewportObservations(...ratios) {
            // null is offscreen; zero is exactly touching the viewport edge.
            // Browsers queue entries only when the flag or threshold index changes.
            const entries = [];
            for (const ratio of ratios) {
                const isIntersecting = ratio !== null, intersectionRatio = ratio ?? 0;
                const index = observer.thresholds.filter(value => value <= intersectionRatio).length;
                if (!lastIntersection || isIntersecting !== lastIntersection.isIntersecting || index !== lastIntersection.index)
                    entries.push({ target: root, isIntersecting, intersectionRatio, boundingClientRect: root.getBoundingClientRect() });
                lastIntersection = { isIntersecting, index };
            }
            if (entries.length) observer.callback(entries, observer);
        },
        get triedBitmaps() { return triedBitmaps; }, get htmlDecodes() { return htmlDecodes; },
        pointer(type, clientX) {
            const event = Object.assign(new Event(type, { cancelable: true }), {
                pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0, clientX, clientY: 160,
                buttons: type === 'pointerdown' || type === 'pointermove' ? 1 : 0,
            });
            Object.defineProperty(event, 'target', { value: root });
            win.dispatchEvent(event);
            return event;
        },
        async tick(ms) {
            time += ms;
            t.mock.timers.tick(ms);
            const queued = [...callbacks.values()];
            callbacks.clear();
            for (const cb of queued) cb(time);
            await setImmediate();
        },
    };
}

for (const [label, start, delta, destination] of [
    ['left', 30, -48, 45],
    ['right', 30, 48, 15],
    ['left around the seam', 105, -48, 0],
    ['right around the seam', 0, 48, 105],
]) {
    test(`a short desktop drag ${label} settles to the next checkpoint in its direction`, async t => {
        const f = fixture(t, { desktopPointer: true });
        await f.player.activate(start);
        await setImmediate();
        f.pointer('pointerdown', 360);
        await f.tick(30);
        f.pointer('pointermove', 360 + delta / 2);
        await f.tick(30);
        f.pointer('pointermove', 360 + delta);
        await f.tick(30);
        const dragDistance = f.player.snapshot().position - start;
        assert.equal(Math.sign(dragDistance), -Math.sign(delta));
        assert.ok(Math.abs(dragDistance) < 7.5, 'The drag does not reach halfway to the neighboring checkpoint');

        f.pointer('pointerup', 360 + delta);
        await setImmediate();
        await f.tick(1200);
        assert.equal(f.player.snapshot().state, 'checkpoint');
        assert.equal(f.player.snapshot().frame, destination);
    });
}

test('desktop movement below 8 px preserves the click and 8 px suppresses it as a drag', async t => {
    const f = fixture(t, { desktopPointer: true });
    await f.player.activate(0);
    await setImmediate();

    f.pointer('pointerdown', 360);
    await f.tick(30);
    assert.equal(f.pointer('pointermove', 353).defaultPrevented, false);
    f.pointer('pointerup', 353);
    assert.equal(f.pointer('click', 353).defaultPrevented, false);
    assert.equal(f.player.snapshot().frame, 0);

    f.pointer('pointerdown', 360);
    await f.tick(30);
    assert.equal(f.pointer('pointermove', 352).defaultPrevented, true);
    f.pointer('pointerup', 352);
    assert.equal(f.pointer('click', 352).defaultPrevented, true);
    await setImmediate();
    await f.tick(1200);
    assert.equal(f.player.snapshot().frame, 15);
});

test('a failed graphics probe displays the decoded image at the current camera even after canvas loss', async t => {
    const f = fixture(t, {unreadableCanvas: true});
    assert.equal(f.root.dataset.orbitCanvasMode, 'readback');
    assert.equal(f.contextOptions.at(-1).willReadFrequently, true);
    await f.player.activate(0);
    assert.equal(f.scene.children[0].src, 'blob:test');
    assert.equal(f.triedBitmaps, 0);
    const initial = f.scene.children[0];
    f.surface.dispatchEvent(new Event('contextlost'));
    f.player.go(1);
    await setImmediate();
    await f.tick(1200);
    assert.notEqual(f.scene.children[0], initial);
    assert.equal(f.scene.dataset.frame, '15');
    f.player.deactivate();
    assert.equal(f.scene.children.length, 0);
});

test('canvas loss on a healthy renderer reveals a camera image until restoration', async t => {
    const f = fixture(t);
    await f.player.activate(0);
    f.surface.dispatchEvent(new Event('contextlost'));
    assert.ok(f.attributes.has('data-orbit-image-only'));
    f.surface.dispatchEvent(new Event('contextrestored'));
    assert.equal(f.attributes.has('data-orbit-image-only'), false);
    assert.equal(f.player.snapshot().frame, 0);
    f.player.deactivate();
    assert.equal(f.poster.src, '');
});

test('orbit entry paints the checkpoint without waiting for the adjacent arc across the 119 → 0 seam', async t => {
    const f = fixture(t, { blocked: 111 });
    assert.equal(f.root.dataset.orbitCanvasMode, 'default');
    await f.player.activate(0);
    assert.equal(f.player.snapshot().state, 'checkpoint');
    assert.equal(f.player.snapshot().requiredTotal, 1);
    assert.equal(f.fetches[0][0], 0);
    f.player.go(-1);
    await setImmediate();
    assert.equal(f.player.snapshot().state, 'buffering');
    assert.equal(f.player.snapshot().frame, 0);
    f.release();
    await setImmediate();
    assert.equal(f.player.snapshot().state, 'settling');
    await f.tick(1200);
    assert.equal(f.player.snapshot().frame, 105);
    assert.equal(f.player.snapshot().state, 'checkpoint');
});

test('an unfinished next arc stays at the checkpoint; the 1.2 second turn begins only when fully decoded', async t => {
    const f = fixture(t, { blocked: 25 });
    await f.player.activate(0);
    f.player.go(1);
    await setImmediate();
    await f.tick(1200);
    assert.equal(f.player.snapshot().frame, 15);
    f.player.go(1);
    await f.tick(500);
    assert.equal(f.player.snapshot().state, 'buffering');
    assert.equal(f.player.snapshot().frame, 15);
    f.release();
    await setImmediate();
    assert.equal(f.player.snapshot().state, 'settling');
    await f.tick(600);
    assert.equal(f.player.snapshot().position, 22.5);
    await f.tick(600);
    assert.equal(f.player.snapshot().frame, 30);
    assert.ok(f.player.snapshot().downloaded < 120);
    assert.equal(f.fetches.some(([index]) => index === 60), false);
});

test('a hung entry decoder falls back to HTML images without waiting for extra decoders', async t => {
    const f = fixture(t, { hangingBitmap: true });
    const entering = f.player.activate(0);
    await setImmediate();
    assert.equal(f.triedBitmaps, 1);
    await f.tick(3000);
    await entering;
    assert.equal(f.player.snapshot().state, 'checkpoint');
    await setImmediate();
    await f.tick(3000);
    assert.equal(f.triedBitmaps, 1);
    assert.ok(f.htmlDecodes >= 1);
    f.release();
    await setImmediate();
    assert.equal(f.lateClosed.length, 1);
});

test('a corrupt frame gets one fresh download, and retry resumes the pending complete route', async t => {
    const f = fixture(t, { corrupt: 25 });
    await f.player.activate(0);
    f.player.go(1);
    await setImmediate();
    await f.tick(1200);
    f.player.go(1);
    await setImmediate();
    assert.equal(f.player.snapshot().state, 'error');
    assert.equal(f.player.snapshot().frame, 15);
    assert.deepEqual(f.fetches.filter(([index]) => index === 25).map(([, cache]) => cache),
        ['force-cache', 'reload']);
    f.release();
    await f.player.retry();
    await f.tick(1200);
    assert.equal(f.player.snapshot().state, 'checkpoint');
    assert.equal(f.player.snapshot().frame, 30);
});

test('a manual pause remains manual when Orbit activates in a hidden tab', async t => {
    const f = fixture(t);
    f.setHidden(true);
    await f.player.activate(15, { position: 15, target: 30, paused: true });
    f.setHidden(false);
    await f.tick(1200);
    assert.equal(f.player.snapshot().state, 'paused');
    assert.equal(f.player.snapshot().userPaused, true);
    assert.equal(f.player.snapshot().frame, 15);
    f.player.resume();
    await setImmediate();
    await f.tick(1200);
    assert.equal(f.player.snapshot().state, 'checkpoint');
    assert.equal(f.player.snapshot().frame, 30);
});

for (const manual of [false, true]) {
    test(`retry preserves a ${manual ? 'manual pause' : 'background pause'} after a frame fails while paused`, async t => {
        const f = fixture(t, { blocked: 25 });
        await f.player.activate(15);
        f.player.go(1);
        await setImmediate();
        assert.equal(f.player.snapshot().state, 'buffering');
        if (manual) f.player.pause();
        f.setHidden(true);
        assert.equal(f.player.snapshot().state, 'paused');
        f.failHeld(25);
        await setImmediate();
        assert.equal(f.player.snapshot().state, 'error');
        assert.equal(f.player.snapshot().userPaused, manual);
        f.setHidden(false);
        f.release();
        await f.player.retry();
        await f.tick(1200);
        if (manual) {
            assert.equal(f.player.snapshot().state, 'paused');
            assert.equal(f.player.snapshot().userPaused, true);
            f.player.resume();
            await f.tick(1200);
        }
        assert.equal(f.player.snapshot().state, 'checkpoint');
        assert.equal(f.player.snapshot().frame, 30);
    });
}

test('retry can decode in the background without advancing Orbit before the tab is visible', async t => {
    const f = fixture(t, { corrupt: 25 });
    await f.player.activate(15);
    f.player.go(1);
    await setImmediate();
    assert.equal(f.player.snapshot().state, 'error');
    f.setHidden(true);
    f.release();
    await f.player.retry();
    await f.tick(1200);
    assert.equal(f.player.snapshot().state, 'paused');
    assert.equal(f.player.snapshot().userPaused, false);
    assert.equal(f.player.snapshot().frame, 15);
    f.setHidden(false);
    await f.tick(1200);
    assert.equal(f.player.snapshot().state, 'checkpoint');
    assert.equal(f.player.snapshot().frame, 30);
});

for (const goDirectly of [false, true]) {
    test(`a broken arc can be ${goDirectly ? 'reversed' : 'cancelled'} at a usable camera without fetching it again`, async t => {
        const f = fixture(t, { corrupt: 25 });
        await f.player.activate(15);
        f.player.go(1);
        await setImmediate();
        assert.equal(f.player.snapshot().state, 'error');
        assert.equal(f.player.snapshot().recovery?.direction, -1);
        assert.equal(f.player.snapshot().recovery?.position, 15);
        f.player.go(1);
        assert.equal(f.player.snapshot().state, 'error', 'the broken direction remains stopped');
        if (!goDirectly) {
            assert.equal(f.player.cancelTurn(), true);
            const parked = f.player.snapshot();
            assert.equal(parked.state, 'checkpoint');
            assert.equal(parked.checkpoint, 1, 'picking has an exact camera again');
            assert.equal(parked.frame, 15);
            assert.equal(parked.error, undefined);
            assert.equal(parked.target, undefined);
        }
        f.player.go(-1);
        await setImmediate();
        await f.tick(1200);
        assert.equal(f.player.snapshot().state, 'checkpoint');
        assert.equal(f.player.snapshot().frame, 0);
        assert.deepEqual(f.fetches.filter(([index]) => index === 25).map(([, cache]) => cache),
            ['force-cache', 'reload']);
    });
}

test('a corrupt restored route still exposes the decoded camera and allows recovery', async t => {
    const f = fixture(t, { corrupt: 25 });
    await f.player.activate(15, { position: 15, target: 30, direction: 1 });
    await setImmediate();
    assert.equal(f.player.snapshot().state, 'error');
    assert.equal(f.player.cancelTurn(), true);
    assert.equal(f.player.snapshot().checkpoint, 1);
});

test('a corrupt entry image has no usable camera to cancel to', async t => {
    const f = fixture(t, { corrupt: 0 });
    await assert.rejects(f.player.activate(0), /Could not prepare orbit frame 0/);
    assert.equal(f.player.snapshot().state, 'error');
    assert.equal(f.player.snapshot().recovery, undefined);
    assert.equal(f.player.cancelTurn(), false);
});

test('retrying a failed entry after returning across the exact article edge unlocks the camera', async t => {
    const f = fixture(t, { corrupt: 0, observeViewport: true });
    f.sendViewportObservations(1);
    await assert.rejects(f.player.activate(0), /Could not prepare orbit frame 0/);
    f.sendViewportObservations(null);
    f.sendViewportObservations(0);
    f.sendViewportObservations(1);
    f.release();
    await f.player.retry();
    await f.player.activate(0);
    assert.equal(f.player.snapshot().state, 'checkpoint');
    assert.equal(f.player.snapshot().checkpoint, 0);
});

test('a queued exit and return apply the newest observation while preserving a manual pause', async t => {
    const f = fixture(t, { observeViewport: true });
    f.sendViewportObservations(1);
    await f.player.activate(105);
    f.sendViewportObservations(null, 1);
    assert.equal(f.player.snapshot().state, 'checkpoint');
    assert.equal(f.player.snapshot().frame, 105);
    f.player.pause();
    f.sendViewportObservations(null);
    f.sendViewportObservations(0);
    f.sendViewportObservations(1);
    assert.equal(f.player.snapshot().state, 'paused');
    assert.equal(f.player.snapshot().userPaused, true);
});
