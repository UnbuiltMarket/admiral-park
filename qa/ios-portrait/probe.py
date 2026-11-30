"""Measure the actual iPhone Safari app using trusted XCUITest gestures."""

import base64
import json
import os
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen


DRIVER = "http://127.0.0.1:4723"
FIXTURE = os.environ.get("IOS_FIXTURE_URL", "http://127.0.0.1:8765/homepage-draft-3/")
OUTPUT = Path(os.environ.get("IOS_EVIDENCE_DIR", "."))
REPORT = {"samples": {}, "errors": []}
WATCH = """
const hero = document.querySelector('#tour [data-admiral-homepage]');
const article = document.querySelector('#article');
const visual = visualViewport;
function box(element) {
    const rect = element?.getBoundingClientRect();
    return rect ? {top:rect.top,bottom:rect.bottom,left:rect.left,width:rect.width,height:rect.height} : null;
}
function shown(element) {
    return element && element.getClientRects().length &&
        getComputedStyle(element).visibility === 'visible' &&
        Number(getComputedStyle(element).opacity) > 0.5;
}
const rootBox = box(hero), articleBox = box(article);
const low = visual.offsetTop, high = low + visual.height;
const canvas = hero?.querySelector('[data-orbit-render-canvas][data-orbit-painted]');
const photograph = [...(hero?.querySelectorAll('[data-orbit-dom-scene] > img,[data-orbit-image-fallback]') || [])]
    .some(img => shown(img) && img.complete && img.naturalWidth > 0);
if (!window.iosAuditEvents) {
    window.iosAuditEvents = [];
    for (const event of ['touchstart','touchend','touchcancel']) window.addEventListener(event, ev => {
        const {clientX:x, clientY:y} = ev.changedTouches[0] || {};
        window.iosAuditEvents.push({event,x,y,trusted:ev.isTrusted,stage:hero?.dataset.homepageStage,t:performance.now()});
    }, {capture:true,passive:true});
}
return {
    userAgent:navigator.userAgent, width:innerWidth, height:innerHeight, scrollY,
    reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
    screen:[screen.width,screen.height], layout:[document.documentElement.clientWidth,document.documentElement.clientHeight],
    viewport:{height:visual.height,width:visual.width,pageTop:visual.pageTop,offsetTop:low,scale:visual.scale},
    root:rootBox, article:articleBox, header:box(document.querySelector('.fixture-header')),
    gardenHeadline:box(hero?.querySelector('[data-phone-sequence-story="garden"] h2')),
    camera:box(hero?.querySelector('[data-orbit-render-canvas]')),
    topCrop:rootBox ? Math.max(0,low-rootBox.top) : null,
    articleVisible:articleBox ? Math.max(0,high-Math.max(low,articleBox.top)) : null,
    stage:hero?.dataset.homepageStage, sequence:hero?.dataset.activeSequence,
    garden:hero?.querySelector('[data-phone-journey-cue="garden"]')?.getClientRects().length > 0,
    orbit:hero?.dataset.orbitState, frame:hero?.dataset.orbitFrame,
    painted:Boolean(photograph || (shown(canvas) && canvas.width > 1)),
    videos:[...(hero?.querySelectorAll('video') || [])].map(v=>({t:v.currentTime,state:v.readyState,error:v.error?.code})),
    touch:window.iosAuditEvents.slice(-20)
};
"""


def rpc(method, path, data=None, timeout=80):
    payload = None if data is None else json.dumps(data).encode()
    req = Request(DRIVER + path, data=payload, method=method, headers={"Content-Type":"application/json"})
    try:
        with urlopen(req, timeout=timeout) as response:
            result = json.load(response)
    except HTTPError as error:
        result = json.load(error)
        raise RuntimeError(f"{method} {path}: {result.get('value', {}).get('message')}") from error
    return result.get("value")


class Safari:
    def __init__(self):
        result = rpc("POST", "/session", {"capabilities":{"alwaysMatch":{
            "platformName":"iOS", "browserName":"Safari",
            "appium:automationName":"XCUITest",
            "appium:udid":os.environ["IOS_SIM_UDID"],
            "appium:safariInitialUrl":FIXTURE,
            "appium:includeSafariInWebviews":True,
            "appium:nativeWebTap":True,
            "appium:webviewConnectTimeout":20000,
            "appium:newCommandTimeout":150,
            "appium:wdaLaunchTimeout":420000,
            "appium:wdaStartupRetries":1,
            "appium:simulatorStartupTimeout":360000,
            "appium:showXcodeLog":True,
        }}}, timeout=960)
        self.id = result["sessionId"]
        self.prefix = "/session/" + self.id
        self.web_context = None

    def call(self, method, endpoint, payload=None):
        return rpc(method, self.prefix + endpoint, payload)

    def native(self):
        self.call("POST", "/context", {"name":"NATIVE_APP"})

    def web(self):
        if self.web_context is None:
            for _ in range(10):
                contexts = self.call("GET", "/contexts")
                self.web_context = next((item for item in contexts if item.startswith("WEBVIEW")), None)
                if self.web_context:
                    break
                time.sleep(.5)
        if not self.web_context:
            raise RuntimeError("No Safari WebView context appeared")
        self.call("POST", "/context", {"name":self.web_context})

    def sample(self):
        return self.execute(WATCH)

    def execute(self, script):
        return self.call("POST", "/execute/sync", {"script":script,"args":[]})

    def capture(self, name):
        state = self.sample()
        REPORT["samples"][name] = state
        print(name, json.dumps(state), flush=True)
        try:
            self.native()
            image = self.call("GET", "/screenshot")
            (OUTPUT / f"{name}.png").write_bytes(base64.b64decode(image))
        finally:
            self.web()
        return state

    def wait(self, name, predicate, timeout=22):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            state = self.sample()
            if predicate(state):
                return self.capture(name)
            time.sleep(.13)
        self.capture(name + "-timeout")
        raise AssertionError(f"Safari did not reach {name}")

    def swipe(self, start, end, horizontal=False, dy=None):
        self.native()
        rect = self.call("GET","/window/rect")
        mid_x = rect["width"] * .5
        mid_y = rect["height"] * .32
        points = (start*rect["width"],mid_y,end*rect["width"],mid_y) if horizontal else (
            mid_x,start*rect["height"],mid_x,end*rect["height"]
        )
        if dy is not None:
            points = mid_x, mid_y, mid_x, mid_y + dy
        from_x, from_y, to_x, to_y = map(round, points)
        self.call("POST","/actions", {"actions":[{
            "type":"pointer", "id":"finger", "parameters":{"pointerType":"touch"},
            "actions":[
                {"type":"pointerMove","duration":0,"x":from_x,"y":from_y},
                {"type":"pointerDown","button":0},
                {"type":"pointerMove","duration":350,"x":to_x,"y":to_y},
                {"type":"pointerUp","button":0},
            ],
        }]})
        self.web()

    def tap_cue(self, selector):
        element = self.call("POST", "/element", {"using":"css selector","value":selector})
        self.call("POST", f"/element/{next(iter(element.values()))}/click", {})

    def dismiss_safari_onboarding(self):
        self.native()
        try:
            source = self.call("GET", "/source")
            if "View Bookmarks" not in source and "You can now view these items" not in source:
                return
            print("Dismissing the native Safari toolbar tip", flush=True)
            close = self.call("POST", "/elements", {"using":"-ios predicate string",
                "value":'type == "XCUIElementTypeButton" AND (name == "Close" OR name == "Dismiss")'})
            if close:
                self.call("POST", f"/element/{next(iter(close[0].values()))}/click", {})
            else:
                # The small close glyph is at the top right of this identified tip.
                rect = self.call("GET", "/window/rect")
                x, y = round(rect["width"] * .906), round(rect["height"] * .71)
                self.call("POST", "/execute/sync", {"script":"mobile: tap","args":[{"x":x,"y":y}]})
            time.sleep(.4)
            after = self.call("GET", "/source")
            assert "View Bookmarks" not in after and "You can now view these items" not in after, (
                "The native Safari toolbar tip remained after dismissal"
            )
        finally:
            self.web()


def run():
    driver = Safari()
    try:
        driver.web()
        driver.call("POST","/url", {"url":FIXTURE})
        driver.dismiss_safari_onboarding()
        opening = driver.wait("opening", lambda state: state.get("stage") == "opening")
        assert opening["width"] < 768 and opening["width"] < opening["height"]
        driver.swipe(.77,.46)
        driver.wait("building", lambda state: state.get("stage") == "building")
        driver.swipe(.78,.48)
        driver.wait("garden", lambda state: state.get("garden"))
        time.sleep(1.5)
        driver.capture("garden-delayed")
        # Seed the offset from the report without racing a gesture that advances Garden.
        driver.execute("window.scrollBy({top:86,behavior:'instant'});")
        time.sleep(.15)
        driver.capture("garden-before-tap")
        driver.tap_cue('[data-phone-journey-cue="garden"]')
        driver.wait("seq03", lambda state: state.get("sequence") == "SEQ_03", timeout=12)
        driver.wait("orbit", lambda state: state.get("stage") == "orbit" and
            state.get("orbit") == "checkpoint" and state.get("painted"))
        driver.swipe(.72,.3,horizontal=True)
        driver.wait("orbit-turned", lambda state: state.get("stage") == "orbit" and
            state.get("orbit") == "checkpoint" and state.get("frame") != "0")
        driver.swipe(0,0,dy=-40)
        time.sleep(.7)
        driver.capture("orbit-short-up")
        driver.swipe(0,0,dy=-105)
        time.sleep(.6)
        driver.capture("orbit-long-up")
        driver.swipe(.34,.79)
        time.sleep(.6)
        driver.capture("orbit-return")
        trusted = [event for state in REPORT["samples"].values() for event in state["touch"] if event["trusted"]]
        assert trusted, "Safari did not report trusted simulator touch input"
        if os.environ.get("IOS_TEST_CANDIDATE") == "1":
            samples = REPORT["samples"]
            for name in ["garden", "garden-delayed", "orbit", "orbit-short-up"]:
                state = samples[name]
                assert state["topCrop"] <= 3 and state["articleVisible"] <= 3, (
                    f"{name} cropped {state['topCrop']}px and showed {state['articleVisible']}px of the article"
                )
            assert samples["orbit-long-up"]["scrollY"] > samples["orbit-short-up"]["scrollY"] + 12, (
                "The dedicated upward swipe must still navigate down the page"
            )
    except Exception:
        try:
            driver.capture("blocked")
        except Exception:
            pass
        raise
    finally:
        try:
            driver.call("DELETE", "")
        except (OSError, RuntimeError):
            pass


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    try:
        run()
    except Exception as error:
        REPORT["errors"].append(str(error))
        raise
    finally:
        (OUTPUT / "geometry.json").write_text(json.dumps(REPORT, indent=2), encoding="utf-8")
