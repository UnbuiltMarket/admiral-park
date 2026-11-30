"""Use XCUITest's actual iOS touch path against a loopback copy of the release."""
import base64
import json
import os
import signal
import subprocess
import threading
import sys
import time
from pathlib import Path

import probe
from probe import Safari

ROOT = Path(__file__).parent
STATE = (ROOT / "layout-state.js").read_text(encoding="utf-8")
OUT = Path(os.environ["IOS_EVIDENCE_DIR"])
OUT.mkdir(parents=True, exist_ok=True)
JOURNEY = {"source":json.loads((OUT.parent / "release-layout-source.json").read_text()), "steps":{}, "errors":[]}
probe.REPORT = JOURNEY
probe.OUTPUT = OUT

class LayoutSafari(Safari):
    def sample(self):
        return self.execute(STATE)

    def capture(self, name):
        state = self.sample()
        JOURNEY["steps"][name] = state
        print(name, json.dumps({k:state.get(k) for k in ("stage","sequence","gate","scrollY","gap","cardToTitle","bottomUncovered","visibleArticle")}), flush=True)
        if state.get("gate"):
            return state
        self.native()
        try:
            shot = self.call("GET","/screenshot")
            (OUT / (name+".png")).write_bytes(base64.b64decode(shot))
        finally:
            self.web()
        return state

    def wait_state(self, label, predicate, timeout=40):
        end = time.monotonic()+timeout
        while time.monotonic()<end:
            state=self.sample()
            if predicate(state):
                return state
            time.sleep(.13)
        self.capture(label+"-timeout")
        raise RuntimeError("Missing stage "+label)

    def gesture_to(self, label, predicate):
        current=None
        for count in range(4):
            self.swipe(.71,.45)
            try:
                current=self.wait_state(label, predicate, timeout=18 if count==0 else 10)
                break
            except RuntimeError:
                if count==3: raise
        return self.capture(label) if current else None

    def enter_fixture(self):
        key=(OUT.parent/"ios-fixture-entry.txt").read_text()
        assert self.execute("return location.origin")== "http://127.0.0.1:8766"
        self.wait_state("guest-form", lambda s:s.get("gate"))
        e=self.call("POST","/element",{"using":"css selector","value":"#admiral-guest-gate input[type=password]"})
        self.call("POST","/element/"+next(iter(e.values()))+"/value",{"text":key,"value":list(key)})
        self.tap_cue("#admiral-guest-gate [type=submit]")
        self.wait_state("unlocked",lambda s:not s.get("gate") and s.get("stage")=="opening")
        time.sleep(.8)

def run():
    phone=LayoutSafari()
    recorder=None
    try:
        phone.web()
        phone.call("POST","/url",{"url":probe.FIXTURE})
        phone.dismiss_safari_onboarding()
        phone.enter_fixture()
        recorder=subprocess.Popen(["xcrun","simctl","io",os.environ["IOS_SIM_UDID"],"recordVideo","--codec=h264","--force",str(OUT/"native-safari-journey.mp4")])
        def capture_playback():
            marker=OUT.parent / "ios-seq03-events.ndjson"
            for _ in range(2200):
                if marker.exists() and "sequence-three-playing" in marker.read_text():
                    subprocess.run(["xcrun","simctl","io",os.environ["IOS_SIM_UDID"],"screenshot",str(OUT/"seq03-native-video-frame.png")],check=False)
                    return
                time.sleep(.085)
        threading.Thread(target=capture_playback,daemon=True).start()
        opening=phone.capture("opening")
        if opening["viewport"]["width"]>=768: raise ValueError("Unexpected layout width")
        phone.gesture_to("building",lambda s:s.get("stage")=="building")
        phone.gesture_to("garden",lambda s:s.get("cue")=="garden" and s.get("stage")=="connection")
        phone.swipe(.70,.45)
        # Observe the last video while it is actually playing. Capture the live native chrome.
        phone.wait_state("seq03-playing",lambda s:s.get("seq03Playback") or s.get("sequence")=="SEQ_03" or s.get("stage")=="orbit", timeout=15)
        seq=phone.capture("seq03-playing")
        phone.wait_state("orbit-ready",lambda s:s.get("stage")=="orbit" and s.get("painted") and s.get("mask")=="ready")
        orb=phone.capture("orbit-ready")
        phone.swipe(.74,.30,horizontal=True)
        phone.wait_state("orbit-turned",lambda s:s.get("stage")=="orbit" and s.get("frame") not in ("0",None) and s.get("mask")=="ready")
        phone.capture("orbit-turned")
        # Leave Orbit using the product's vertical gesture. If toolbar/transition consumes
        # a gesture, repeat only while the stage is stationary.
        for _ in range(4):
            phone.swipe(.62,.42)
            time.sleep(.35)
            if phone.sample()["scrollY"]>=100: break
        first=phone.capture("infographic")
        if first["scrollY"]<40: raise AssertionError("Trusted vertical gesture did not enter the article")
        for _ in range(7):
            if phone.sample()["scrollY"]>1250: break
            phone.swipe(.78,.32)
            time.sleep(.25)
        deep=phone.capture("article-down")
        if deep["scrollY"]<=first["scrollY"]+150: raise AssertionError("Did not advance in article")
        phone.swipe(.43,.61)
        time.sleep(.7)
        up=phone.capture("article-reverse-up")
        phone.swipe(.63,.45)
        time.sleep(.7)
        down=phone.capture("article-reverse-down")
        for _ in range(14):
            sample=phone.sample()
            if sample["documentHeight"]-sample["scrollY"]-sample["viewport"]["height"]<120: break
            phone.swipe(.78,.27)
            time.sleep(.22)
        foot=phone.capture("bottom-down")
        phone.swipe(.35,.65)
        time.sleep(.85)
        rev=phone.capture("bottom-reverse-up")
        phone.swipe(.63,.41)
        time.sleep(.85)
        end=phone.capture("bottom-reverse-down")
        # XCUITest can scroll the browser chrome in addition to the document. Validate both.
        states=[first,deep,up,down,foot,rev,end]
        anchors=[s["article"]["documentTop"] for s in states]
        titles=[s["firstTitle"]["documentTop"] for s in states]
        gaps=[s["cardToTitle"] for s in states if s["cardToTitle"] is not None]
        viewports=[s["viewport"]["height"] for s in states]
        JOURNEY["checks"]={
            "trustedTouch":any(event[1] for s in states for event in s["trustedTouches"]),
            "filmClocks":end["films"],"stageVisualHeightError":{"seq03":abs(seq["hero"]["height"]-seq["viewport"]["height"]),"orbit":abs(orb["hero"]["height"]-orb["viewport"]["height"])},
            "maxCroppedOrUncoveredAtRest":max(seq["topCrop"],seq["bottomUncovered"],orb["topCrop"],orb["bottomUncovered"]),
            "articleDocumentTopRange":max(anchors)-min(anchors),"firstTitleDocumentTopRange":max(titles)-min(titles),
            "visibleCardToTitleRange":max(gaps)-min(gaps) if gaps else None,
            "stageArticleSeamRange":max(abs(s["gap"]) for s in states),
            "nativeViewportHeightRange":max(viewports)-min(viewports),"nativeViewportHeightValues":viewports,
            "topToolbarChanged":max(viewports)-min(viewports)>3,
            "upwardReversalScrolled":up["scrollY"]<deep["scrollY"] or rev["scrollY"]<foot["scrollY"],
            "downwardReversalScrolled":down["scrollY"]>up["scrollY"] or end["scrollY"]>rev["scrollY"],
        }
        playback=end.get("seq03Playback")
        if playback:
            box=playback["root"]
            vp=playback["viewport"]
            JOURNEY["checks"]["seq03PlaybackViewportHeightError"]=abs(box["height"]-vp["height"])
            JOURNEY["checks"]["seq03PlaybackBottomUncovered"]=max(0,vp["top"]+vp["height"]-box["bottom"])
            JOURNEY["checks"]["seq03PlaybackTopCropped"]=max(0,vp["top"]-box["top"])
        print("Checks",json.dumps(JOURNEY["checks"]),flush=True)
        assert JOURNEY["checks"]["trustedTouch"]
        assert playback and 0<playback["time"]<3 and (OUT/"seq03-native-video-frame.png").is_file(), "Missing SEQ03 playback frame"
        assert JOURNEY["checks"]["seq03PlaybackViewportHeightError"]<=3 and JOURNEY["checks"]["seq03PlaybackBottomUncovered"]<=3 and JOURNEY["checks"]["seq03PlaybackTopCropped"]<=3
        assert JOURNEY["checks"]["upwardReversalScrolled"] and JOURNEY["checks"]["downwardReversalScrolled"]
        assert abs(orb["gap"])<=3 and JOURNEY["checks"]["stageArticleSeamRange"]<=3
        assert JOURNEY["checks"]["maxCroppedOrUncoveredAtRest"]<=3
        assert max(JOURNEY["checks"]["stageVisualHeightError"].values())<=3
        assert JOURNEY["checks"]["articleDocumentTopRange"]<=3
        assert JOURNEY["checks"]["firstTitleDocumentTopRange"]<=3
    except BaseException as e:
        JOURNEY["errors"].append(str(e))
        try: phone.capture("interrupted")
        except Exception: pass
        raise
    finally:
        (OUT/"geometry.json").write_text(json.dumps(JOURNEY,indent=2),encoding="utf-8")
        if recorder is not None and recorder.poll() is None:
            recorder.send_signal(signal.SIGINT)
            try: recorder.wait(timeout=14)
            except subprocess.TimeoutExpired: recorder.terminate()
        try: phone.call("DELETE","")
        except Exception: pass

if __name__=="__main__":
    try:
        run()
    except Exception as exc:
        (OUT/"failure.json").write_text(json.dumps({"reason":str(exc),"steps":list(JOURNEY["steps"])},indent=2),encoding="utf-8")
        raise
