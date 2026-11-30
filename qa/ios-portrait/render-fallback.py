"""Run native MobileSafari without WDA. Inputs use the page's own buttons and scripted scrolling."""
import json
import os
import signal
from pathlib import Path
import subprocess
import sys
import time

here = Path(__file__).parent
site = Path(sys.argv[1])
out = Path(os.environ["IOS_EVIDENCE_DIR"]) / "scripted-native-rendering"
out.mkdir(parents=True, exist_ok=True)
state = (here / "layout-state.js").read_text()
fixture_key = (site.parent / "ios-fixture-entry.txt").read_text()
helper = site.parent / "simulator-window"
script = "const tryNativeDrag="+json.dumps(helper.is_file())+";const fixtureEntry=" + json.dumps(fixture_key) + ";\nfunction sampleLayout(){\n" + state + "\n}\n" + (here / "render-fallback.js").read_text()
(site / "qa-render.js").write_text(script)
item = site / "index.html"
html = item.read_text()
assert html.count("</body>") == 1
item.write_text(html.replace("</body>", '<script src="/qa-render.js" defer></script></body>'))
recordfile = site.parent / "render-fallback-events.ndjson"
report = {"input": "Scripted page controls and scrollTo inside native iOS MobileSafari; Safari toolbar state is unchanged unless the browser moves it.", "steps":{}}
sim = os.environ["IOS_SIM_UDID"]
names = {"opening","building","garden","orbit-ready","infographic","article-down","article-reverse-up","article-reverse-down","bottom-down","bottom-reverse-up","bottom-reverse-down"}
def screenshot(name):
    subprocess.run(["xcrun","simctl","io",sim,"screenshot",str(out / (name+".png"))],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=15)
server = subprocess.Popen([sys.executable, str(here/"serve.py"), str(site), "8766", str(recordfile)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
recorder = None
try:
    time.sleep(.5)
    subprocess.run(["xcrun","simctl","openurl",sim,"http://127.0.0.1:8766/?qa-render=1"],check=True,timeout=40)
    end = time.monotonic()+240
    offset=0
    finished=False
    while time.monotonic()<end and not finished:
        if server.poll() is not None:
            raise RuntimeError("Loopback server lost")
        if recordfile.is_file():
            with recordfile.open(encoding="utf-8") as evidence:
                evidence.seek(offset)
                lines=evidence.readlines()
                offset=evidence.tell()
            for line in lines:
                msg=json.loads(line)
                event,name=msg.get("event"),msg.get("name")
                if event=="native-drag" and name in ("up","down") and helper.is_file():
                    command=subprocess.run([str(helper),name],timeout=8,check=False)
                    if command.returncode:
                        print("Simulator window drag unavailable, diagnostic", command.returncode,flush=True)
                if event=="sequence-three-playing":
                    screenshot("seq03-native-video-frame")
                if event=="render-state" and name in names:
                    report["steps"][name]=msg["state"]
                    if name=="opening":
                        recorder=subprocess.Popen(["xcrun","simctl","io",sim,"recordVideo","--codec=h264","--force",str(out/"native-safari-journey.mp4")],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                    screenshot(name)
                    print("MobileSafari",name,"y=",msg["state"]["scrollY"],"seam=",msg["state"]["gap"],flush=True)
                if event=="render-failed":
                    report["stoppedAt"]={"name":name,"reason":msg.get("state")}
                    raise RuntimeError("Scripted rendering stopped at "+str(name))
                if event=="render-finished":
                    finished=True
        time.sleep(.1)
    if not finished:
        raise RuntimeError("No MobileSafari completion event before deadline")
    steps=report["steps"]
    assert not (names-steps.keys()), "Missing reported stages"
    article_states=[steps[n] for n in names if n.startswith(("article","bottom","infographic"))]
    anchor=[s["article"]["documentTop"] for s in article_states]
    title=[s["firstTitle"]["documentTop"] for s in article_states]
    seq=steps["orbit-ready"]["seq03Playback"]
    assert seq, "SEQ03 playback unobserved"
    report["checks"]={"articleDocumentTopRange":max(anchor)-min(anchor),"firstTitleDocumentTopRange":max(title)-min(title),
        "stageArticleSeam":max(abs(s["gap"]) for s in article_states),
        "seq03HeightError":abs(seq["root"]["height"]-seq["viewport"]["height"]),
        "orbitHeightError":abs(steps["orbit-ready"]["hero"]["height"]-steps["orbit-ready"]["viewport"]["height"])}
    metrics = article_states
    report["observations"]={"articleViewportValues":[s["viewport"]["height"] for s in metrics],
        "cardToTitle":[s["cardToTitle"] for s in metrics],
        "trustedGestures":sum(bool(e.get("delivered")) for e in steps["bottom-reverse-down"]["inputs"]),
        "inputs":steps["bottom-reverse-down"]["inputs"]}
    print("Checks",json.dumps(report["checks"]), "observations",json.dumps(report["observations"]),flush=True)
    assert max(report["checks"].values())<=3, "MobileSafari fixture geometry exceeded tolerance"
    assert steps["article-down"]["scrollY"]>steps["article-reverse-up"]["scrollY"], "Article did not move"
    assert steps["bottom-reverse-up"]["scrollY"]<steps["bottom-down"]["scrollY"], "Foot reversal did not move"
finally:
    server.terminate()
    if recorder is not None and recorder.poll() is None:
        recorder.send_signal(signal.SIGINT)
        try: recorder.wait(timeout=12)
        except subprocess.TimeoutExpired: recorder.terminate()
    (out/"geometry.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
