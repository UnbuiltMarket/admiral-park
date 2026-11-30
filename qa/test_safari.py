"""Exercise the released tour in native macOS Safari, without Selenium."""

import base64
import json
import os
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


DRIVER = "http://127.0.0.1:4444"
FIXTURE = os.environ.get("SAFARI_FIXTURE_URL", "http://127.0.0.1:8765/homepage-draft-3")
LIVE = "https://admiralpark.hu/homepage-draft-3"
EVIDENCE = Path(os.environ.get("SAFARI_EVIDENCE_DIR") or os.environ.get("RUNNER_TEMP") or ".")
GUEST_CODE = os.environ.get("HOMEPAGE_GUEST_CODE", "")
GATE_INPUT = '#admiral-guest-gate input[type="password"]'


MONITOR = """
(() => {
const channel = document.createElement('meta');
channel.id = 'safari-tour-audit';
document.head.append(channel);
const audit = {wheels: [], films: {}};
const root = () => [...document.querySelectorAll('[data-admiral-homepage]')]
    .find(el => el.getClientRects().length && el.getBoundingClientRect().width);
const visible = el => !!el?.getBoundingClientRect().width &&
    getComputedStyle(el).visibility === 'visible' && Number(getComputedStyle(el).opacity) > 0;
window.addEventListener('wheel', event => {
    if (audit.wheels.length >= 100) return;
    const d = event.deltaY * ([1, 16, innerHeight][event.deltaMode] || 1);
    audit.wheels.push({event, d, at: performance.now(), y: scrollY, stage: root()?.dataset.homepageStage});
}, {capture: true, passive: true});
audit.inputs = () => audit.wheels.map(({event, d, at, y, stage}) => ({
    d, at, y, stage, trusted: event.isTrusted, cancelled: event.defaultPrevented
}));
audit.state = () => {
    const hero = root(), d = hero?.dataset || {}, box = hero?.getBoundingClientRect();
    const canvas = hero?.querySelector('[data-orbit-render-canvas][data-orbit-painted]');
    const photograph = [...(hero?.querySelectorAll('[data-orbit-dom-scene] > img, [data-orbit-image-fallback]') || [])]
        .some(img => visible(img) && img.complete && img.naturalWidth > 0);
    const article = document.getElementById('article');
    return {path: location.pathname, motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        w: innerWidth, h: innerHeight, y: scrollY, top: box?.top, now: performance.now(),
        bridge: !!window.admiralTourStartup, inputReady: d.journeyInputReady === 'true',
        locked: document.documentElement.hasAttribute('data-admiral-guest-locked') || !!document.getElementById('admiral-guest-gate'),
        mountAvailable: typeof window.mountTour === 'function', articleTop: article?.getBoundingClientRect().top,
        stage: d.homepageStage, orbit: d.orbitState, frame: d.orbitFrame, camera: d.orbitCheckpoint,
        mask: d.orbitMaskState, maskCamera: d.orbitMaskCheckpoint,
        painted: photograph || (!!canvas && visible(canvas) && canvas.width > 1),
        cue: hero?.querySelector('[data-seq3-garden-cue]')?.dataset.visible === 'true',
        videos: [...(hero?.querySelectorAll('video') || [])].map(v => ({t: v.currentTime, ready: v.readyState, paused: v.paused, error: v.error?.code})),
    };
};
const monitoredVideos = new WeakMap();
for (const kind of ['playing', 'timeupdate', 'ended', 'error']) document.addEventListener(kind, event => {
    const video = event.target;
    const hero = video.closest?.('[data-admiral-homepage]');
    if (!(video instanceof HTMLVideoElement) || hero?.dataset.homepageNavActive !== 'true') return;
    const name = hero.dataset.activeSequence;
    if (!/^SEQ_0[123]$/.test(name)) return;
    const stats = audit.films[name] ||= {playing: 0, ended: 0, error: 0, max: 0, frames: 0, frameTime: 0};
    if (kind !== 'timeupdate') stats[kind]++;
    if (video.readyState >= 2) stats.max = Math.max(stats.max, video.currentTime);
    if (kind === 'playing' && video.requestVideoFrameCallback && monitoredVideos.get(video) !== name) {
        monitoredVideos.set(video, name);
        const frame = (_, info) => {
            if (hero.dataset.activeSequence !== name || !video.isConnected) return;
            stats.frames++;
            stats.frameTime = Math.max(stats.frameTime, info.mediaTime);
            if (!video.ended && !video.paused) video.requestVideoFrameCallback(frame);
            else monitoredVideos.delete(video);
        };
        video.requestVideoFrameCallback(frame);
    }
}, true);
const snapshot = () => ({state: audit.state(), inputs: audit.inputs(), films: audit.films});
channel.addEventListener('safari-audit-read', () => {channel.content = JSON.stringify(snapshot());});
channel.addEventListener('safari-audit-clear', () => {audit.wheels = [];});
channel.addEventListener('safari-audit-mount-after-held', () => {
    const before = snapshot(), {state, inputs} = before;
    if (state.bridge && !state.inputReady && Math.abs(state.y) <= 2 && Math.abs(state.top) <= 2 &&
        inputs.some(e => e.d > 0 && e.trusted && e.cancelled)) window.mountTour();
    channel.content = JSON.stringify(before);
});
})();
"""


class Safari:
    def __init__(self):
        self.session = None

    @staticmethod
    def http(method, route, body=None):
        data = None if body is None else json.dumps(body).encode("utf-8")
        request = Request(DRIVER + route, data=data, method=method, headers={"Content-Type": "application/json"})
        try:
            with urlopen(request, timeout=40) as response:
                return json.load(response).get("value")
        except HTTPError as exc:
            # Never echo a WebDriver response or body from a form interaction.
            raise RuntimeError(f"SafariDriver {method} failed with HTTP {exc.code}") from None

    def start(self):
        for _ in range(35):
            try:
                if self.http("GET", "/status")["ready"]:
                    break
            except (RuntimeError, URLError):
                pass
            time.sleep(.3)
        created = self.http("POST", "/session", {"capabilities": {"alwaysMatch": {
            "browserName": "safari", "pageLoadStrategy": "eager",
        }}})
        self.session = created["sessionId"]
        caps = created["capabilities"]
        assert caps.get("browserName", "").lower() == "safari" and caps.get("platformName") == "macOS", caps
        assert caps.get("safari:useSimulator") is not True, "Expected Safari on the macOS host"
        self.command("/window/rect", {"width": 1280, "height": 782})
        return {k: caps.get(k) for k in ("browserName", "browserVersion", "platformName", "safari:platformVersion", "safari:platformBuildVersion")}

    def command(self, route, body=None, method="POST"):
        return self.http(method, f"/session/{self.session}{route}", body)

    def js(self, script, *args):
        return self.command("/execute/sync", {"script": script, "args": list(args)})

    def state(self):
        return (self.audit() or {}).get("state")

    def audit(self, action="read"):
        return self.js("""
            const channel = document.getElementById('safari-tour-audit');
            if (!channel) return null;
            channel.dispatchEvent(new Event('safari-audit-' + arguments[0]));
            return channel.content ? JSON.parse(channel.content) : null;
        """, action)

    def wait(self, label, condition, timeout=45):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            result = condition()
            if result:
                return result
            time.sleep(.12)
        raise AssertionError(f"{label} timed out, state {self.state()}")

    def until(self, label, condition, timeout=45):
        def sample():
            state = self.state()
            return state if state and condition(state) else None
        return self.wait(label, sample, timeout)

    def open(self, url):
        self.command("/actions", method="DELETE")
        self.command("/url", {"url": url})
        # Install in Safari's page world. Read it back through a DOM element.
        self.js("const script=document.createElement('script'); script.textContent=arguments[0]; document.head.append(script); script.remove();", MONITOR)
        self.wait("Safari page-world monitor", self.audit, 5)

    def wheel(self, delta, point=None):
        # Release before a gesture. SafariDriver can send a reverse input on
        # release, which would otherwise clear the pre-hydration wheel intent.
        self.command("/actions", method="DELETE")
        time.sleep(.4)
        x, y = point or self.js("return [Math.floor(innerWidth*.52), Math.floor(innerHeight*.48)]")
        self.command("/actions", {"actions": [{"type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"},
            "actions": [{"type": "pointerMove", "origin": "viewport", "x": x, "y": y, "duration": 45}]}]})
        self.audit("clear")
        self.command("/actions", {"actions": [{"type": "wheel", "id": "wheel", "actions": [{
            "type": "scroll", "origin": "viewport", "x": x, "y": y, "deltaX": 0, "deltaY": delta, "duration": 50,
        }]}]})

    def inputs(self):
        return self.audit()["inputs"]

    def screenshot(self, name):
        if self.js("return !!document.querySelector('#admiral-guest-gate,[data-admiral-guest-locked]')"):
            return
        png = base64.b64decode(self.command("/screenshot", method="GET"), validate=True)
        if not png.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError("SafariDriver did not return a PNG screenshot")
        (EVIDENCE / f"safari-nov30-{name}.png").write_bytes(png)


def delivered(events, delta, consumed=None):
    forward = [event for event in events if event["trusted"] and event["d"] > 0]
    assert sum(event["d"] for event in forward) >= delta * .8, f"Trusted wheel input shortfall: {events}"
    if consumed is not None:
        assert all(event["cancelled"] == consumed for event in forward), events
    return forward[0]["at"]


def orbit_ready(state):
    return (state.get("stage") == "orbit" and state.get("orbit") == "checkpoint" and state.get("painted") and
            state.get("mask") == "ready" and state.get("camera") is not None and state.get("camera") == state.get("maskCamera"))


def journey(safari, report):
    report["first_landing"] = safari.until("SEQ01 arrival", lambda s: s.get("stage") == "building", 65)
    for seq, end in (("SEQ_02", lambda s: s["cue"]), ("SEQ_03", orbit_ready)):
        safari.wheel(180)
        report[seq] = {"landing": safari.until(f"{seq} arrival", end, 70), "input": safari.inputs()}
        delivered(report[seq]["input"], 180)
    report["films"] = safari.audit()["films"]
    for seq in ("SEQ_01", "SEQ_02", "SEQ_03"):
        stats = report["films"].get(seq, {})
        assert stats.get("playing", 0) > 0 and max(stats.get("frameTime", 0), stats.get("max", 0)) >= .35, (seq, stats)


def next_camera(safari, report):
    before = safari.until("painted Orbit checkpoint", orbit_ready)
    safari.screenshot("orbit-landing")
    point = safari.js("""
        const el = [...document.querySelectorAll('[data-orbit-viewport]')].find(e => e.getBoundingClientRect().width > 0);
        const r = el.getBoundingClientRect();
        return [Math.round(r.x + .52 * r.width), Math.round(r.y + .42 * r.height)];
    """)
    expected = (int(before["frame"]) + 15) % 120
    safari.wheel(160, point)
    after = safari.until("one Orbit checkpoint", lambda s: orbit_ready(s) and int(s["frame"]) == expected, 40)
    events = safari.inputs()
    delivered(events, 160)
    report["orbit_move"] = {"from": before["frame"], "to": after["frame"], "input": events}
    safari.screenshot("orbit-next-checkpoint")


def fresh_unmounted(safari, url):
    safari.open(url)
    state = safari.until("unmounted SSR opening with startup bridge", lambda s: s["bridge"] and s["mountAvailable"] and s.get("stage") == "opening", 25)
    assert not state["motion"], "Normal motion is required to verify all three videos"
    assert not state["inputReady"] and not state["locked"] and abs(state["top"]) <= 2 and abs(state["y"]) <= 2, state
    return state


def held_journey(safari, report):
    report["initial"] = fresh_unmounted(safari, FIXTURE)
    safari.wheel(900)
    # Snapshot and mount in the same roundtrip so the held intent cannot time out mid-check.
    report["held"] = safari.audit("mount-after-held")
    held = report["held"]["state"]
    assert held["bridge"] and not held["inputReady"] and abs(held["y"]) <= 2 and abs(held["top"]) <= 2, held
    delivered(report["held"]["inputs"], 900, True)
    report["replayed"] = safari.until("early trusted wheel entered SEQ01 without a second gesture", lambda s: s["inputReady"] and s.get("stage") == "approach", 25)
    journey(safari, report)
    next_camera(safari, report)


def expired_startup(safari, report):
    report["initial"] = fresh_unmounted(safari, FIXTURE + "?safari-qa=fail-open")
    safari.wheel(900)
    report["held"] = safari.state()
    report["first_input"] = safari.inputs()
    first = delivered(report["first_input"], 900, True)
    assert report["held"]["bridge"] and abs(report["held"]["y"]) <= 2, report["held"]
    expired = safari.until("startup releases its hold after 2.5 seconds", lambda s: not s["bridge"], 7)
    elapsed = expired["now"] - first
    assert 2350 <= elapsed <= 4300 and not expired["inputReady"], (elapsed, expired)
    report["released_after_ms"] = round(elapsed)
    safari.wheel(900)
    moved = safari.until("ordinary document scroll before mount", lambda s: s["y"] >= s["h"] * .6 and s.get("articleTop", s["h"] + 1) < s["h"], 6)
    report["second_input"] = safari.inputs()
    delivered(report["second_input"], 900, False)
    assert not moved["inputReady"] and not moved["bridge"], moved
    report["scrolled"] = moved
    safari.screenshot("startup-fail-open")


def published_journey(safari, report):
    safari.open(LIVE)
    safari.wait("ordinary published guest form", lambda: safari.js("return !!document.querySelector(arguments[0])", GATE_INPUT), 20)
    element = safari.command("/element", {"using": "css selector", "value": GATE_INPUT})
    field = element["element-6066-11e4-a52e-4f735466cecf"]
    safari.command(f"/element/{field}/value", {"text": GUEST_CODE})
    safari.command(f"/element/{field}/value", {"text": "\ue007"})
    state = safari.until("published opening after the form unlocks", lambda s: not s["locked"] and s["inputReady"] and s.get("stage") == "opening", 25)
    assert not state["motion"], "Normal motion is required to verify all three published videos"
    report["unlocked"] = state
    safari.wheel(180)
    safari.until("published native scroll entered SEQ01", lambda s: s.get("stage") == "approach", 25)
    report["first_input"] = safari.inputs()
    delivered(report["first_input"], 180)
    journey(safari, report)
    safari.screenshot("published-orbit")


def main():
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    safari = Safari()
    report = {}
    cases = [("held_journey", held_journey), ("startup_fail_open", expired_startup)]
    if GUEST_CODE:
        cases.append(("published_journey", published_journey))
    try:
        report["safari"] = safari.start()
        for name, check in cases:
            result = report[name] = {}
            try:
                check(safari, result)
                result["passed"] = True
            except Exception as exc:
                result["passed"] = False
                result["error"] = str(exc)
                if name != "published_journey":
                    try:
                        safari.screenshot(name + "-failure")
                    except (ValueError, RuntimeError):
                        pass
    except Exception as exc:
        report["startup_error"] = str(exc)
    finally:
        if safari.session:
            try:
                safari.command("", method="DELETE")
            except (RuntimeError, URLError):
                pass
        output = json.dumps(report, ensure_ascii=False, indent=2)
        if GUEST_CODE:
            output = output.replace(GUEST_CODE, "[redacted]")
        (EVIDENCE / "safari-nov30-results.json").write_text(output + "\n", encoding="utf-8")
        print(output, flush=True)
    return int(bool(report.get("startup_error")) or not all(report.get(name, {}).get("passed") for name, _ in cases))


if __name__ == "__main__":
    raise SystemExit(main())
