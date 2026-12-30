"""Time the first sequence after an immediate gesture and after the full opening cue in Safari.
Each job has its own new host. First visit is cold. Reverse order on a second visit.
Only the local test entry and timing probes differ from the live HTML.
"""
import atexit
import queue
import tempfile
from pathlib import Path
import hashlib
import json
import re
import secrets
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import urlopen

SITE = 'https://admiralpark.hu/'

import sys
CHECK = r"""
(async function(){
const now=()=>Math.round(performance.now()), pause=ms=>new Promise(r=>setTimeout(r,ms));
const send=(name,v)=>fetch('/observations',{method:'POST',body:JSON.stringify([name,v])});
const phone=PHONE_MODE,mode=MODE_NAME,trial=TRIAL_NO,trusted=mode==='swipe',delayed=mode!=='early';
const root=()=>[...document.querySelectorAll('[data-admiral-homepage]')].find(e=>e.offsetWidth);
const stage=()=>root()?.dataset.homepageStage;
const video=()=>root()?.querySelector('video[data-admiral-hero-video]');
const wait=async (name,p,ms=20000)=>{const end=now()+ms;do{const x=p();if(x)return x;await pause(24)}while(now()<end);throw Error(name)};
const result={trial,mode,phone,view:[innerWidth,innerHeight],loader:false};
let active=true,started=false,touchY;
try{
 const sample=v=>v?[v.readyState,Math.round(v.currentTime*1000),v.paused]:null;
 const input=await wait('guest',()=>document.querySelector('#admiral-guest-gate input'));
 input.value='LOCAL_GUEST_VALUE';
 input.dispatchEvent(new Event('input',{bubbles:true}));
 result.guest=now();
 input.closest('form').requestSubmit();
 await wait('opening',()=>!document.querySelector('#admiral-guest-gate')&&root()?.dataset.journeyInputReady==='true'&&stage()==='opening',45000);
 result.ready=now();
 result.initial=sample(video());
 result.offset=scrollY;
 if(delayed){
   await wait('typed caption',()=>document.querySelector('[data-ap-typed]')&&!document.querySelector('[data-ap-typing]'));
   result.typed=now();
   await wait('revealed cue',()=>{
    const selector=phone?'[data-phone-journey-cue="opening"]':'[data-framer-name^="SEQ01 scroll"]';
    for(const cue of document.querySelectorAll(selector+' .admiral-scroll-cue')){
     if(!cue.offsetWidth||!cue.offsetHeight)continue;
     const b=cue.getBoundingClientRect();
     if(b.top<0||b.top>=innerHeight) continue;
     if(cue.getAnimations().some(a=>a.animationName==='ap-cue-intro'&&a.playState!=='finished'))continue;
     const style=getComputedStyle(cue);
     if(style.visibility==='visible'&&Number(style.opacity)>.98&&now()-result.typed>=650)return true;
    }
   });
   result.cue=now();
 }
 const v=video();
 if(!v||document.hidden||stage()!=='opening')throw Error('missing visible opening video');
 result.before=sample(v);result.rfvc=!!v.requestVideoFrameCallback;
 const start=()=>{if(started)return;started=true;result.intent=now()};
 let frameTime=0;
 const watch=new WeakSet();
 function hook(el){
   if(!el||watch.has(el)||!el.requestVideoFrameCallback)return;
   watch.add(el);
   const frame=(clock,m)=>{
     if(!active)return;
     if(started&&m.mediaTime>.001&&!el.paused&&!el.seeking&&el===video()&&stage()==='approach'){
       result.frame??=now();frameTime=m.mediaTime;
     }
     if(!result.visible)el.requestVideoFrameCallback(frame);
   };
   el.requestVideoFrameCallback(frame);
 }
 hook(v);
 const event=e=>{
   if(!started||e.target!==video()||stage()!=='approach')return;
   result[e.type]??=now();
 };
 for(const name of ['playing','waiting','play'])document.addEventListener(name,event,true);
 const observer=new MutationObserver(()=>{if(started&&stage()==='approach')result.accepted??=now()});
 observer.observe(root(),{attributes:true,attributeFilter:['data-homepage-stage']});
 function measure(){
   if(!active)return;
   if(started&&stage()==='approach'){
     const el=video();hook(el);
     result.accepted??=now();
     const loading=root().querySelector('[data-journey-loading]');
     if(loading&&loading.offsetWidth&&+getComputedStyle(loading).opacity>.05){result.loader=true;result.loaderStart??=now()-result.intent;result.loaderLast=now()-result.intent;}
     if(el&&!el.paused&&!el.seeking&&el.currentTime>.001&&el.offsetWidth){
       if(frameTime>0||!el.requestVideoFrameCallback){
         const opacity=+getComputedStyle(el).opacity;
         if(opacity>.01)result.visible??=now();
         if(opacity>.9)result.full??=now();
       }
     }
   }
   requestAnimationFrame(measure);
 }
 requestAnimationFrame(measure);
 if(trusted){
   addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY;result.down=now();result.trusted=e.isTrusted},{capture:true,passive:true});
   addEventListener('touchmove',e=>{if(touchY-e.touches[0]?.clientY>=28)start()},{capture:true,passive:true});
   await send('next','up');
 }else{
   const clientX=Math.floor(innerWidth*.52),clientY=Math.floor(innerHeight*.48);
   const target=document.elementFromPoint(clientX,clientY)||root();
   if(phone){
     const fire=(type,y)=>{
       const touch={clientX,clientY:y,identifier:1,target},points=type==='touchend'?[]:[touch];
       const e=new Event(type,{bubbles:true,cancelable:true,composed:true});
       Object.assign(e,{touches:points,targetTouches:points,changedTouches:[touch]});
       target.dispatchEvent(e);
     };
     fire('touchstart',clientY); start();fire('touchmove',clientY-100);fire('touchend',clientY-100);
   }else{
     start();target.dispatchEvent(new WheelEvent('wheel',{clientX,clientY,deltaY:235,bubbles:true,cancelable:true}));
   }
 }
 await wait('input',()=>started,16000);
 await wait('first sequence',()=>stage()==='building',36000);
 result.arrival=now();active=false;observer.disconnect();
 for(const k of ['accepted','playing','frame','visible','full','arrival'])if(result[k]!=null)result[k+'Ms']=result[k]-result.intent;
 result.openToInput=result.intent-result.guest;
 if(result.visible)result.openToVisible=result.visible-result.guest;
 result.hidden=document.hidden;
 if(!result.playing||result.hidden)throw Error('unconfirmed playback');
}catch(e){active=false;result.error=String(e).slice(0,120);result.stage=stage();result.y=scrollY}
await send('trial'+trial,result);
NEXT_STEP
})();
"""
_SWIPES = r"""
import Foundation
import XCTest

final class Swipes: XCTestCase {
    @MainActor
    func testOrbit() async throws {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.activate()
        let endpoint = URL(string: "http://localhost:PORT/next")!
        let request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        let deadline = Date().addingTimeInterval(275)
        let left = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.52, dy: 0.52))
        let right = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.52, dy: 0.30))
        print("Safari active",safari.state.rawValue)
        while Date() < deadline {
            let (response, _) = try await URLSession.shared.data(for: request)
            let cmd = String(decoding: response, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
            switch cmd {
            case "done": return
            case "wait": try await Task.sleep(nanoseconds: 80_000_000)
            case "up": left.press(forDuration: 0.035, thenDragTo: right)
            default: XCTFail("Unexpected swipe command"); return
            }
        }
        XCTFail("Swipe test timed out")
    }
}
"""

_PROJECT = """// !$*UTF8*$!
{
 archiveVersion = 1;
 classes = {};
 objectVersion = 56;
 objects = {
  A00000000000000000000001 = { isa = PBXProject; buildConfigurationList = A00000000000000000000002;
    compatibilityVersion = "Xcode 14.0"; developmentRegion = en; knownRegions = (en, Base);
    mainGroup = A00000000000000000000004; productRefGroup = A00000000000000000000005;
    projectDirPath = ""; projectRoot = ""; targets = (A00000000000000000000006); };
  A00000000000000000000002 = { isa = XCConfigurationList; buildConfigurations = (A00000000000000000000003); defaultConfigurationName = Debug; };
  A00000000000000000000003 = { isa = XCBuildConfiguration; name = Debug; buildSettings = {
    SDKROOT = iphoneos; IPHONEOS_DEPLOYMENT_TARGET = 16.0; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = 1;
    ONLY_ACTIVE_ARCH = YES; CLANG_ENABLE_MODULES = YES; SWIFT_OPTIMIZATION_LEVEL = "-Onone"; }; };
  A00000000000000000000004 = { isa = PBXGroup; children = (A00000000000000000000007, A00000000000000000000005); sourceTree = "<group>"; };
  A00000000000000000000005 = { isa = PBXGroup; children = (A00000000000000000000008); name = Products; sourceTree = "<group>"; };
  A00000000000000000000006 = { isa = PBXNativeTarget; buildConfigurationList = A00000000000000000000009;
    buildPhases = (A0000000000000000000000B, A0000000000000000000000C); buildRules = (); dependencies = ();
    name = Orbit; productName = Orbit; productReference = A00000000000000000000008; productType = "com.apple.product-type.bundle.ui-testing"; };
  A00000000000000000000007 = { isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = Orbit.swift; sourceTree = "<group>"; };
  A00000000000000000000008 = { isa = PBXFileReference; explicitFileType = wrapper.cfbundle; path = Orbit.xctest; sourceTree = BUILT_PRODUCTS_DIR; };
  A00000000000000000000009 = { isa = XCConfigurationList; buildConfigurations = (A0000000000000000000000A); defaultConfigurationName = Debug; };
  A0000000000000000000000A = { isa = XCBuildConfiguration; name = Debug; buildSettings = {
    PRODUCT_NAME = Orbit; PRODUCT_BUNDLE_IDENTIFIER = hu.admiralpark.qa.Orbit; GENERATE_INFOPLIST_FILE = YES;
    LD_RUNPATH_SEARCH_PATHS = "$(inherited) @executable_path/Frameworks @loader_path/Frameworks"; }; };
  A0000000000000000000000B = { isa = PBXSourcesBuildPhase; buildActionMask = 2147483647;
    files = (A0000000000000000000000D); runOnlyForDeploymentPostprocessing = 0; };
  A0000000000000000000000C = { isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
  A0000000000000000000000D = { isa = PBXBuildFile; fileRef = A00000000000000000000007; };
 };
 rootObject = A00000000000000000000001;
}
"""

_TARGET = """<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="A00000000000000000000006"
    BuildableName="Orbit.xctest" BlueprintName="Orbit" ReferencedContainer="container:Orbit.xcodeproj"/>"""
_SCHEME = f"""<?xml version="1.0" encoding="UTF-8"?>
<Scheme version="1.7">
 <BuildAction parallelizeBuildables="NO" buildImplicitDependencies="YES">
  <BuildActionEntries>
   <BuildActionEntry buildForTesting="YES" buildForRunning="NO" buildForProfiling="NO" buildForArchiving="NO" buildForAnalyzing="NO">
    {_TARGET}
   </BuildActionEntry>
  </BuildActionEntries>
 </BuildAction>
 <TestAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB"
  selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES">
  <Testables><TestableReference skipped="NO" parallelizable="NO">{_TARGET}</TestableReference></Testables>
 </TestAction>
</Scheme>
"""


def run_swipes(udid, port):
    """Call after simctl openurl. Serve one plain-text command per GET /next."""
    with tempfile.TemporaryDirectory(prefix="orbit-swipes-") as directory:
        root = Path(directory)
        project = root / "Orbit.xcodeproj"
        schemes = project / "xcshareddata" / "xcschemes"
        schemes.mkdir(parents=True)
        (root / "Orbit.swift").write_text(_SWIPES.replace("PORT", str(int(port))))
        (project / "project.pbxproj").write_text(_PROJECT)
        (schemes / "Orbit.xcscheme").write_text(_SCHEME)
        subprocess.run(["xcodebuild", "-quiet", "-project", "Orbit.xcodeproj", "-scheme", "Orbit",
                        "-destination", f"platform=iOS Simulator,id={udid}", "-derivedDataPath", "Build",
                        "-parallel-testing-enabled", "NO", "test"], cwd=directory, check=True, timeout=560)





def log(name,data):
    print("OBS",name,json.dumps(data,ensure_ascii=True),flush=True)

def simulator():
    devices=json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
    choices=[(os,phone) for os,phones in devices.items() for phone in phones if '.iOS-' in os and phone['name'].startswith('iPhone')]
    if not choices: raise RuntimeError('No iPhone simulator installed')
    os,phone=max(choices,key=lambda p:('.iOS-18-' in p[0],p[1]['name'] in ('iPhone 16','iPhone 17','iPhone 15'),p[0],p[1]['name']))
    log('iphone',[os,phone['name']])
    udid=phone['udid']
    subprocess.run(['xcrun','simctl','bootstatus',udid,'-b'],check=True,timeout=360,stdout=subprocess.DEVNULL)
    # On a cold runner, start Safari before asking Launch Services to open the test URL.
    try:
        subprocess.run(['xcrun','simctl','launch',udid,'com.apple.mobilesafari'],check=False,timeout=60)
    except subprocess.TimeoutExpired:
        log('warmup','Safari launch timed out, retrying via openurl')
    return udid


def run():
    device, first = sys.argv[1:3]
    assert device in ('iphone','mac') and first in ('early','cue')
    phone=device=='iphone'
    if phone:
        udid=simulator()
        atexit.register(subprocess.run,['xcrun','simctl','shutdown',udid],timeout=45)
    with urlopen(SITE,timeout=45) as f:
        data=f.read()
    html=data.decode()
    log('page',hashlib.sha256(data).hexdigest()[:14])
    order=[first,'cue' if first=='early' else 'early']
    if phone:
        order.append('swipe')
    else:
        order += [first,order[1]]
    log('order',order)
    pages={}
    for i,mode in enumerate(order):
        key=secrets.token_hex(8)
        doc,n=re.subn(r'const digest = "[a-f0-9]{64}";', 'const digest = "'+hashlib.sha256(key.encode()).hexdigest()+'";',html)
        assert n==1
        after="await send('complete',true);" if i==len(order)-1 else "location.replace('/?trial=%d');"%(i+1)
        if i==1 and phone:
            after="""await send('compile',true);
while((await (await fetch('/ready',{cache:'no-store'})).text())!=='yes')await pause(300);
"""+after
        test=CHECK.replace('LOCAL_GUEST_VALUE',key).replace('PHONE_MODE',json.dumps(phone)).replace('MODE_NAME',json.dumps(mode)).replace('TRIAL_NO',str(i)).replace('NEXT_STEP',after)
        pages['/?trial=%d'%i]=doc.replace('</body>','<script>'+test+'</script></body>',1).encode()
    opened=threading.Event()
    ready=threading.Event()
    compile_test=threading.Event()
    done=threading.Event()
    results={}
    commands=queue.Queue()
    class Page(BaseHTTPRequestHandler):
        def do_POST(self):
            size=int(self.headers.get('Content-Length',0))
            if self.path!='/observations' or self.headers.get('Origin')!=base or not 1<=size<=3500:
                self.send_error(400)
                return
            name,value=json.loads(self.rfile.read(size))
            if name=='next' and value=='up':commands.put(value)
            if name=='compile':compile_test.set()
            if re.fullmatch('trial[0-3]',name):
                log(name,value)
                results[name]=value
            self.send_response(204)
            self.end_headers()
            if name=='complete':done.set()
        def do_GET(self):
            kind='text/plain'
            if self.path=='/next':
                ready.set()
                try: cmd=commands.get_nowait()
                except queue.Empty: cmd='done' if done.is_set() else 'wait'
                content=cmd.encode()
            elif self.path=='/ready':
                content=b'yes' if ready.is_set() else b'no'
            elif self.path in pages:
                opened.set()
                log('application',self.headers.get('User-Agent','')[:160])
                kind='text/html; charset=utf-8'
                content=pages[self.path]
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type',kind)
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(content)
        def log_message(self,*args):
            pass
    with ThreadingHTTPServer(('127.0.0.1',0),Page) as local:
        threading.Thread(target=local.serve_forever,daemon=True).start()
        base='http://127.0.0.1:%s'%local.server_port
        url=base+'/?trial=0'
        if phone:
            for attempt in range(3):
                subprocess.run(['xcrun','simctl','openurl',udid,url],check=False)
                if opened.wait(35):break
            else:raise TimeoutError('No Safari navigation')
            if not compile_test.wait(210):raise TimeoutError('Initial visits')
            run_swipes(udid,local.server_port)
        else:
            subprocess.run(['open','-a','Safari',url],check=True)
        if not done.wait(40 if phone else 290):raise TimeoutError('Safari did not finish')
        local.shutdown()
    log('summary',{k:[v['mode'],v.get('playingMs'),v.get('visibleMs'),v.get('error')] for k,v in results.items()})
    assert len(results)==len(order)
    assert all(not v.get('error') and 'playingMs' in v for v in results.values())
    if phone:assert results['trial2'].get('trusted')

if __name__=='__main__':
    run()
