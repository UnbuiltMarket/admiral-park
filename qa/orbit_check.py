"""Exercise the Mobile Safari swipe pacing in a loopback copy of the published site."""
import hashlib
import json
import re
import secrets
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import urlopen

SITE = 'https://admiralpark.hu/'
CHECK = r"""
(async function(){
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function send(name,value){
  await fetch('/observations',{method:'POST',body:JSON.stringify([name,value])});
}
const root=()=>[...document.querySelectorAll('[data-admiral-homepage]')].find(x=>x.offsetWidth);
const info=()=>root()?.dataset||{};
const sample=()=>{
  const d=info(),p=root()?.querySelector('[data-orbit-floorplan]');
  return {ms:Math.round(performance.now()),stage:d.homepageStage,state:d.orbitState,frame:d.orbitFrame,
      downloaded:d.orbitReady,decoded:d.orbitBuffered,hover:d.orbitMaskHovered,mask:d.orbitMaskState,
      loader:!!root()?.querySelector('[data-journey-loading]'),plan:p?.alt,width:p?.naturalWidth,
      format:p?.currentSrc.split('.').pop().split('?')[0],surface:d.orbitBeautySurface,hidden:document.hidden};
};
const wait=async(label,get,timeout=25000)=>{
  const t=performance.now();
  do{const result=get();if(result)return result;await sleep(60)}while(performance.now()-t<timeout);
  throw Error(label);
};

const round=Number(new URL(location.href).searchParams.get('trial')||0);
const trial=(round===1||round===2)?1:0;
const native=USE_NATIVE&&round>=2;
const tag=k=>(native?'':'rapid_')+(trial?'paced_':'current_')+k;
try{
  await send(tag('browser'),[navigator.userAgent,innerWidth,innerHeight,navigator.maxTouchPoints,matchMedia('(prefers-reduced-motion: reduce)').matches]);
  const input=await wait('local fixture',()=>document.querySelector('#admiral-guest-gate input'));
  input.value='LOCAL_GUEST_VALUE';
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.closest('form').requestSubmit();
  await wait('viewer',()=>info().homepageStage==='orbit'&&info().orbitState==='checkpoint',55000);
  const viewer=root(), d=viewer.dataset, now=()=>performance.now();
  const cache=()=>new Set(d.orbitResidentFrames.split(',').filter(Boolean).map(Number));
  const idle=()=>d.orbitState==='checkpoint'&&d.orbitLocked==='false'&&d.orbitSuspended==='false';
  const warm=()=>idle()&&+d.orbitReady===120&&+d.orbitBuffered===31&&cache().size===31;
  await send(tag('entry'),{...sample(),cap:d.orbitCacheLimit,blend:d.orbitFrameBlend,mode:window.qaMode});
  if(window.qaMode!==trial||+d.orbitCacheLimit!==31||matchMedia('(prefers-reduced-motion: reduce)').matches)
    throw Error('unexpected timing, buffer or reduced motion');
  await wait('all 120 with 31 decoded',warm,55000);
  await sleep(500);
  const box=viewer.querySelector('[data-orbit-render-canvas]').getBoundingClientRect();
  const y=Math.round(box.y+box.height/2);
  await send(tag('ready'),{...sample(),y,cache:[...cache()]});
  function dispatch(dir){
    const x=innerWidth*(dir>0?.69:.31),target=document.elementFromPoint(x,y);
    function touch(type,u){
      const e=new Event(type,{bubbles:true,cancelable:true,composed:true});
      const p={clientX:x-u*dir*innerWidth*.38,clientY:y,identifier:7,target};
      Object.assign(e,{touches:type==='touchend'?[]:[p],changedTouches:[p]});
      target.dispatchEvent(e);
    }
    touch('touchstart',0);
    let i=0;
    function move(){
      touch('touchmove',++i/8);
      if(i<8)requestAnimationFrame(move);else touch('touchend',1);
    }
    requestAnimationFrame(move);
  }
  for(const [label,dir] of [['left',1],['right',-1]]){
    await wait('restore',warm);
    for(let n=0;n<(native?1:8);n++){
      await wait('ready',native||n<4?warm:idle);
      const start=+d.orbitFrame,route=Array.from({length:15},(_,j)=>(start+dir*(j+1)+120)%120);
      const target=route[14],drawn=[],samples=[],times=[];
      let point,trigger,end,trust,buffer,ready,raf,loading=false;
      function watch(e){
        const p=e.touches[0];
        if(e.type==='touchstart'){
          point=p;trust=e.isTrusted;
          if(native)void send(tag('finger_'+label),[p.clientX,p.clientY,trust]);
          const c=cache();buffer=c.size;ready=route.filter(v=>c.has(v)).length;
        }
        if(e.type==='touchmove'&&point&&trigger===undefined&&Math.abs(p.clientX-point.clientX)>=12)trigger=now();
        if(e.type==='touchend'||e.type==='touchcancel')end=now();
      }
      const events=['touchstart','touchmove','touchend','touchcancel'];
      for(const type of events)document.addEventListener(type,watch,true);
      function record(){
        const k=+d.orbitFrameFrom;
        if(route.includes(k)&&k!==drawn.at(-1)){drawn.push(k);times.push(now());}
      }
      function sampleFrame(){
        const k=+d.orbitFrameFrom;
        if(route.includes(k)&&k!==samples.at(-1))samples.push(k);
        raf=requestAnimationFrame(sampleFrame);
      }
      const obs=new MutationObserver(record);
      obs.observe(viewer,{attributes:true,attributeFilter:['data-orbit-frame-from']});
      raf=requestAnimationFrame(sampleFrame);
      if(native)await send('next',label);else dispatch(dir);
      await wait('swipe '+label+n,()=>{
        if(viewer.querySelector('[data-journey-loading="orbit"]'))loading=true;
        return end!==undefined&&idle()&&+d.orbitFrame===target;
      },native&&n===0?505000:35000);
      await new Promise(r=>requestAnimationFrame(r));
      obs.disconnect();cancelAnimationFrame(raf);
      for(const type of events)document.removeEventListener(type,watch,true);
      if(!trigger||trust!==native||document.hidden||drawn.at(-1)!==target)throw Error('touch or endpoint mismatch');
      const ms=times.map(v=>Math.round(v-trigger));
      await send(tag(label+n),{start,target,trust,buffer,ready,drawn,samples,ms,release:Math.round(end-trigger),loading});
    }
  }
  if(round<3)location.replace('/?trial='+(round+1)+'#orbit');
  else await send('complete',true);
}catch(error){await send('failure',[String(error).slice(0,125),sample()]);}
})();
"""

HERO = 'https://framerusercontent.com/sites/3toc9FBCJgdXRoG7j23Le2/L6v6b4hEOYijZnF5cKhGy0vB3-FXCAJn35QK-E-GFkY.DrLGLPbw.mjs'
SHA = 'b6dcf426039c57f56ac093155225187db4ec52ec6f18b8dff631c1afb7ca68f4'
NATIVE = True
"""Xcode-only Mobile Safari gesture driver for a booted iOS simulator."""
import subprocess
import tempfile
from pathlib import Path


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
        let request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        let deadline = Date().addingTimeInterval(275)
        let left = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.30, dy: 0.38))
        let right = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.70, dy: 0.38))
        print("Safari active",safari.state.rawValue)
        while Date() < deadline {
            let (response, _) = try await URLSession.shared.data(for: request)
            let cmd = String(decoding: response, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
            switch cmd {
            case "done": return
            case "wait": try await Task.sleep(nanoseconds: 150_000_000)
            case "left": right.press(forDuration: 0.035, thenDragTo: left)
            case "right": left.press(forDuration: 0.035, thenDragTo: right)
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
    subprocess.run(['xcrun','simctl','bootstatus',udid,'-b'],check=True,timeout=345,stdout=subprocess.DEVNULL)
    return udid

def run():
    udid=simulator()
    import atexit
    atexit.register(subprocess.run,['xcrun','simctl','shutdown',udid],timeout=45)
    with urlopen(SITE,timeout=30) as f:
        data=f.read()
        html=data.decode()
        log('page',hashlib.sha256(data).hexdigest()[:14])
    assert HERO in html
    with urlopen(HERO,timeout=30) as f:
        module=f.read()
    assert hashlib.sha256(module).hexdigest()==SHA
    src=module.decode().replace('from"./','from"'+HERO.rsplit('/',1)[0]+'/')
    gate='zt.length&&(Ve.elapsed=0)'
    assert src.count(gate)==1
    modules={}
    pages={}
    for phase,trial in enumerate((0,1,1,0)):
        key=secrets.token_hex(8)
        doc,n=re.subn(r'const digest = "[a-f0-9]{64}";', 'const digest = "'+hashlib.sha256(key.encode()).hexdigest()+'";',html)
        assert n==1 and 'admiralFirstFlight' in doc
        target='/test'+str(trial)+'.mjs'
        version=src.replace(gate,'(Ve.elapsed=0)') if trial else src
        modules[target]=('window.qaMode='+str(trial)+';'+version).encode()
        mapping=json.dumps({'imports':{HERO:target}})
        doc=doc.replace('<head>','<head><script type="importmap">'+mapping+'</script>',1)
        doc=doc.replace('href="'+HERO+'"','href="'+target+'"')
        test=CHECK.replace('LOCAL_GUEST_VALUE',key).replace('USE_NATIVE',json.dumps(NATIVE))
        path='/' if not phase else '/?trial='+str(phase)
        pages[path]=doc.replace('</body>','<script>'+test+'</script></body>',1).encode()
    done=threading.Event()
    opened=threading.Event()
    passed=False
    scripted_done=threading.Event()
    import queue
    commands=queue.Queue()
    class Page(BaseHTTPRequestHandler):
        def do_POST(self):
            nonlocal passed
            size=int(self.headers.get('Content-Length',0))
            if self.path!='/observations' or self.headers.get('Origin')!=base or not 1<=size<=2000:
                self.send_error(400)
                return
            name,value=json.loads(self.rfile.read(size))
            if name=='rapid_paced_right7':scripted_done.set()
            if name=='next' and value in ('left','right'):
                commands.put(value)
            else: log(name,value)
            self.send_response(204)
            self.end_headers()
            if name in ('failure','complete'):
                passed=name=='complete' and value is True
                done.set()
        def do_GET(self):
            if self.path=='/next':
                try: cmd=commands.get_nowait()
                except queue.Empty: cmd='done' if done.is_set() else 'wait'
                self.send_response(200)
                self.send_header('Cache-Control','no-store')
                self.end_headers()
                self.wfile.write(cmd.encode())
                return
            if self.path in modules:
                self.send_response(200)
                self.send_header('Content-Type','text/javascript; charset=utf-8')
                self.end_headers()
                self.wfile.write(modules[self.path])
                return
            if self.path not in pages:
                self.send_error(404)
                return
            opened.set()
            log('application',self.headers.get('User-Agent','')[:150])
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(pages[self.path])
        def log_message(self,*args):
            pass
    with ThreadingHTTPServer(('127.0.0.1',0),Page) as local:
        threading.Thread(target=local.serve_forever,daemon=True).start()
        base='http://127.0.0.1:%s'%local.server_port
        # Cold simulator launches can time out even when Safari eventually opens.
        for attempt in range(3):
            subprocess.run(['xcrun','simctl','openurl',udid,base+'/#orbit'],check=False)
            if opened.wait(35): break
        else: raise TimeoutError('Safari did not request the page')
        # Run both scripted laps before starting Xcode to keep compiler load out of the comparison.
        if NATIVE:
            for _ in range(225):
                if done.is_set(): break
                if scripted_done.wait(1):
                    run_swipes(udid,local.server_port)
                    break
        if not done.wait(235):
            raise TimeoutError('No completion message from the local Safari fixture')
        local.shutdown()
        assert passed, 'Failed Safari check'

if __name__=='__main__':
    run()
