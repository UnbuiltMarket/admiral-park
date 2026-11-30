"""Measure frame decoding from the three public production URLs in native Safari."""
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import platform
import sys
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


BASE = "https://cdn.jsdelivr.net/gh/UnbuiltMarket/admiral-park@"
SHARED = BASE + "d1378960808e1163e9abb27c8d5cd74c30ed461d/assets/videos/homepage/"
CLIPS = [
    ("SEQ01", SHARED + "seq-01/portrait/lake-approach-take-2.mp4", "metadata"),
    ("SEQ02", SHARED + "seq-02/portrait/pool.mp4", "none"),
    ("SEQ03", BASE + "c69792a571e2657d8cfe0e413380369012ba095d/assets/videos/homepage/seq-03/portrait/seq3-v2.mp4", "none"),
]
HTML = b"""<!doctype html><meta charset=utf-8><title>Admiral Park native portrait MP4</title>
<style>video { display: block; width: 270px; height: 480px; background: #10243a }</style>
<button id="play">Play the portrait clip</button><video id="video" muted playsinline crossorigin="anonymous"></video>
<script>
const media = document.querySelector('#video');
window.timeline = []; window.frames = []; window.rejected = null;
for (const type of ['loadstart','loadedmetadata','loadeddata','canplay','play','playing','timeupdate','waiting','stalled','error','ended']) {
    media.addEventListener(type, () => timeline.push({type, time: media.currentTime, ready: media.readyState}));
}
if ('requestVideoFrameCallback' in media) {
    const onFrame = (_, frame) => {
        frames.push({mediaTime: frame.mediaTime, presentedFrames: frame.presentedFrames});
        media.requestVideoFrameCallback(onFrame);
    };
    media.requestVideoFrameCallback(onFrame);
}
document.querySelector('#play').onclick = async () => {
    media.preload = 'auto';
    media.muted = true;
    try { await media.play(); } catch (error) { rejected = {name: error.name, message: error.message}; }
};
</script>"""


class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/":
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(HTML)))
        self.end_headers()
        self.wfile.write(HTML)

    def log_message(self, *_args):
        pass


def rpc(method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    request = Request("http://127.0.0.1:4444" + path, data=data, method=method, headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)["value"]
    except HTTPError as error:
        raise RuntimeError(f"SafariDriver {method} {path}: {error.read().decode()[:350]}") from error


STATE = """return {
    url: media.currentSrc, time: media.currentTime, duration: media.duration,
    width: media.videoWidth, height: media.videoHeight, paused: media.paused,
    ready: media.readyState, network: media.networkState, crossOrigin: media.crossOrigin,
    muted: media.muted, playsInline: media.playsInline, preload: media.preload,
    error: media.error && {code: media.error.code, message: media.error.message}, rejected,
    frameCount: frames.length, firstFrame: frames[0], lastFrame: frames.at(-1),
    totalVideoFrames: media.getVideoPlaybackQuality?.().totalVideoFrames,
    timeline: timeline.slice(-35),
};"""


def probe(session, address, output, clip, fragment=False):
    label, media_url, preload = clip
    variant = "fragment" if fragment else "bare"
    url = media_url + ("#t=0.001" if fragment else "")
    prefix = "/session/" + session

    def execute(script, *args):
        return rpc("POST", prefix + "/execute/sync", {"script": script, "args": list(args)})

    rpc("POST", prefix + "/url", {"url": address})
    execute("media.preload = arguments[1]; media.src = arguments[0];", url, preload)
    before = execute(STATE)
    button = rpc("POST", prefix + "/element", {"using": "css selector", "value": "#play"})
    element_id = button["element-6066-11e4-a52e-4f735466cecf"]
    rpc("POST", prefix + "/element/" + element_id + "/click", {})

    deadline = time.monotonic() + 14
    samples = []
    while True:
        state = execute(STATE)
        samples.append({"time": state["time"], "frames": state["frameCount"], "qualityFrames": state.get("totalVideoFrames")})
        rendered = state["frameCount"] >= 3 or (state.get("totalVideoFrames") or 0) >= 3
        advanced = state["time"] - before["time"] >= 0.8
        if (advanced and rendered) or state["error"] or state["rejected"] or time.monotonic() >= deadline:
            break
        time.sleep(.2)
    result = {"label": label, "variant": variant, "requestedUrl": url, "initialPreload": preload,
              "initialTime": before["time"], "advancedAndRendered": advanced and rendered,
              "browser": state, "samples": samples}
    try:
        capture = rpc("GET", prefix + "/screenshot")
        (output / f"{label.lower()}-{variant}.png").write_bytes(base64.b64decode(capture))
    except RuntimeError as error:
        result["screenshotError"] = str(error)
    return result


def run(output):
    output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), Fixture)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f"http://127.0.0.1:{server.server_port}/"
    deadline = time.monotonic() + 15
    while True:
        try:
            if rpc("GET", "/status").get("ready"):
                break
        except URLError:
            pass
        if time.monotonic() >= deadline:
            raise TimeoutError("SafariDriver never reported ready")
        time.sleep(.3)

    created = rpc("POST", "/session", {"capabilities": {"alwaysMatch": {"browserName": "safari", "pageLoadStrategy": "eager"}}})
    session = created["sessionId"]
    observed = {"os": platform.mac_ver()[0], "machine": platform.machine(),
                "capabilities": {key: created["capabilities"].get(key) for key in ("browserName", "browserVersion", "platformName")},
                "results": []}
    try:
        assert sys.platform == "darwin" and observed["capabilities"]["browserName"].lower() == "safari", observed["capabilities"]
        rpc("POST", "/session/" + session + "/url", {"url": address})
        observed["userAgent"] = rpc("POST", "/session/" + session + "/execute/sync", {"script": "return navigator.userAgent", "args": []})
        for variant, clips in ((False, CLIPS), (True, CLIPS[:2])):
            for clip in clips:
                try:
                    result = probe(session, address, output, clip, variant)
                except Exception as error:
                    result = {"label": clip[0], "variant": "fragment" if variant else "bare", "infrastructureError": str(error)}
                observed["results"].append(result)
                print(json.dumps(result), flush=True)
    finally:
        (output / "results.json").write_text(json.dumps(observed, indent=2) + "\n")
        print(json.dumps({k: v for k, v in observed.items() if k != "results"}), flush=True)
        rpc("DELETE", "/session/" + session)
        server.shutdown()

    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as file:
            file.write(f"Native Safari {observed['capabilities']['browserVersion']} on macOS {observed['os']}.\n\n")
            for result in observed["results"]:
                browser = result.get("browser", {})
                file.write(f"- {result['label']} {result['variant']}: time {browser.get('time')}, "
                           f"{browser.get('frameCount')} frame callbacks, advanced and rendered {result.get('advancedAndRendered')}.\n")
    if not all(result.get("advancedAndRendered") for result in observed["results"] if result["variant"] == "bare"):
        raise SystemExit("At least one bare production clip did not advance with rendered frames")


if __name__ == "__main__":
    run(Path(sys.argv[1]))
