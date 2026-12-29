"""Exercise the hosted build in the Safari application with scripted page events."""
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
const wheel=()=>{
  const clientX=Math.floor(innerWidth*.52),clientY=Math.floor(innerHeight*.48);
  const target=document.elementFromPoint(clientX,clientY)||root();
  target.dispatchEvent(new WheelEvent('wheel',{clientX,clientY,deltaY:235,bubbles:true,cancelable:true}));
};
const point=(u,v)=>{
  const b=root().querySelector('[data-orbit-render-canvas]').getBoundingClientRect();
  return {clientX:Math.round(b.left+u*b.width),clientY:Math.round(b.top+v*b.height)};
};
const fire=(type,pos,buttons)=>{
  const el=document.elementFromPoint(pos.clientX,pos.clientY)||root();
  const opts={...pos,pointerType:'mouse',pointerId:1,isPrimary:true,buttons,button:type==='pointermove'?-1:0,bubbles:true,cancelable:true,composed:true};
  el.dispatchEvent(type==='click'?new MouseEvent(type,opts):new PointerEvent(type,opts));
};
const films={},videoEvents=[];
for(const name of ['playing','ended','error','pause','waiting']){
 document.addEventListener(name,e=>{
  const v=e.target,hero=v.closest?.('[data-admiral-homepage]');
  if(v.tagName!=='VIDEO'||!hero?.offsetWidth)return;
  const seq=hero.dataset.activeSequence;
  videoEvents.push([Math.round(performance.now()),seq,name,+v.currentTime.toFixed(2),v.readyState]);
  if(name==='ended'||name==='pause')films[seq]=Math.max(films[seq]||0,+v.currentTime.toFixed(2));
 },true);
}
document.addEventListener('timeupdate',e=>{
 const v=e.target,hero=v.closest?.('[data-admiral-homepage]');
 if(!hero?.offsetWidth || v.tagName!=='VIDEO')return;
 const seq=hero.dataset.activeSequence;
 films[seq]=Math.max(films[seq]||0,+v.currentTime.toFixed(2));
},true);
try{
  await send('browser',[navigator.userAgent,innerWidth,innerHeight,matchMedia('(prefers-reduced-motion: reduce)').matches]);
  const input=await wait('local fixture',()=>document.querySelector('#admiral-guest-gate input'));
  input.value='LOCAL_GUEST_VALUE';
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.closest('form').requestSubmit();
  await wait('opening',()=>!document.querySelector('#admiral-guest-gate')&&info().journeyInputReady==='true'&&info().homepageStage==='opening');
  const firstScroll=performance.now();
  let playing=0;
  document.addEventListener('playing',event=>{
    if(!playing&&event.target.closest?.('[data-admiral-homepage]')?.offsetWidth)playing=Math.round(performance.now()-firstScroll);
  },true);
  wheel();await sleep(380);await send('first-scroll',sample());
  await wait('first arrival',()=>info().homepageStage==='building',40000);await sleep(1250);
  await send('first-play-ms',playing);
  wheel();await wait('cue',()=>root()?.querySelector('[data-seq3-garden-cue][data-visible="true"]'),40000);await sleep(750);
  wheel();await wait('viewer',()=>info().homepageStage==='orbit'&&info().orbitState==='checkpoint',40000);
  await send('entry',sample());await send('films',films);
  await send('video',videoEvents.slice(-25));
  const turns=[],timing=[],viewer=root(),orbit=viewer.dataset;
  let metrics;
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
    const t=performance.now();
    const res=draw.apply(this,args);
    if(metrics){
      const dur=performance.now()-t;
      metrics.longestDraw=Math.max(metrics.longestDraw,Math.round(dur));
      metrics.totalDraw+=Math.round(dur);
      metrics.draws++;
    }
    return res;
  };
  for(let n=1;n<=8;n++){
    const arrow=await wait('arrow',()=>root().querySelector('[data-orbit-side-arrow="next"]:enabled'));
    const t=performance.now(),start=info().orbitFrame;
    const startPaint=orbit.orbitFrameFrom,ready=+orbit.orbitBuffered;
    let firstMove=0,loader=false,painted=null,angles=0,second=null;
    const observer=new MutationObserver(()=>{
      if(orbit.orbitFrameFrom===startPaint)return;
      ++angles;
      if(painted===null)painted=Math.round(performance.now()-t);
      else if(second===null)second=Math.round(performance.now()-t);
    });
    observer.observe(viewer,{attributes:true,attributeFilter:['data-orbit-frame-from']});
    const meter=setInterval(()=>{
      if(!firstMove&&info().orbitFrame!==start)firstMove=Math.round(performance.now()-t);
      if(root()?.querySelector('[data-journey-loading="orbit"]'))loader=true;
    },40);
    const x=metrics={ticks:0,draws:0,longestDraw:0,totalDraw:0,gap:0};
    let last=t,tick;
    const track=()=>{
      const now=performance.now();
      x.ticks++;
      if(!x.raf)x.raf=Math.round(now-t);
      x.gap=Math.max(x.gap,Math.round(now-last));last=now;
      tick=requestAnimationFrame(track);
    };
    tick=requestAnimationFrame(track);
    arrow.click();
    x.click=Math.round(performance.now()-t);
    await sleep(390);
    x.mid=Math.round(performance.now()-t);
    const mid=sample();
    await wait('turn '+n,()=>info().orbitState==='checkpoint'&&Number(info().orbitFrame)===(15*n)%120,15000);
    clearInterval(meter);observer.disconnect();cancelAnimationFrame(tick);
    timing.push(metrics);metrics=null;
    turns.push([info().orbitFrame,mid.frame,mid.loader,Math.round(performance.now()-t),firstMove,loader,painted,ready,angles,second]);
    if(n===1){await sleep(2700);await send('rest',sample())}
  }
  await send('turns',turns);await send('timing',timing);await send('lap',sample());
  if(turns.some(turn=>turn[6]===null))throw Error('missing paint');
  await wait('warm reserve',()=> +info().orbitBuffered===78,15000);
  if(+info().orbitCacheLimit!==78||+info().orbitReady!==120)throw Error('frame counts');
  await send('warm',sample());
  await sleep(600);
  fire('pointerdown',point(.72,.42),1);
  for(let n=1;n<=15;n++){fire('pointermove',point(.72-n*.025,.42),1);await sleep(38)}
  fire('pointerup',point(.345,.42),0);
  await wait('drag',()=>info().orbitState==='checkpoint'&&Number(info().orbitFrame)!==0,12000);
  await sleep(850);await send('drag',sample());
  const ids=new Set();
  let selected,position,src;
  for(const [x,y] of [[.28,.48],[.54,.32],[.7,.45],[.52,.55],[.34,.34],[.65,.24],[.45,.42],[.43,.28]]){
    position=point(x,y);fire('pointermove',position,0);await sleep(750);
    const data=sample();
    if(!data.hover||ids.has(data.hover)||!data.width||!data.plan?.startsWith(data.hover))continue;
    ids.add(data.hover);await send('hover',data);
    if(ids.size>=2){selected=data.hover;src=root().querySelector('[data-orbit-floorplan]').currentSrc;break}
  }
  if(!selected)throw Error('matching previews');
  fire('pointerdown',position,1);await sleep(90);fire('pointerup',position,0);fire('click',position,0);
  const card=await wait('detail plan',()=>{
    for(const host of root().querySelectorAll('[data-orbit-detail-card] *')){
      const img=host.shadowRoot?.querySelector('img[data-detail-image="plan"]');
      if(img?.naturalWidth&&img.getBoundingClientRect().width)return [host.closest('[data-orbit-detail-card]').dataset.apartmentId,
          img.alt,img.naturalWidth,img.naturalHeight,img.currentSrc===src];
    }
  },15000);
  await send('card',card);
  if(card[0]!==selected||!card[4])throw Error('card mismatch');
  if(+info().orbitReady!==120||+info().orbitBuffered>78)throw Error('frame counts');
  // A brief start can still hide a premature cut to the final still.
  if(!(films.SEQ_01>=3.65&&films.SEQ_02>=2.7&&films.SEQ_03>=2.62))throw Error('film progress');
  await send('complete',true);
}catch(error){
  await send('failure',[String(error).slice(0,125),sample()]);
}
})();

"""

# Paired experiment on the same Mac. The production website is unchanged.
COMPARE = r"""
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
const wheel=()=>{
  const clientX=Math.floor(innerWidth*.52),clientY=Math.floor(innerHeight*.48);
  const target=document.elementFromPoint(clientX,clientY)||root();
  target.dispatchEvent(new WheelEvent('wheel',{clientX,clientY,deltaY:235,bubbles:true,cancelable:true}));
};
const trial=Number(new URL(location.href).searchParams.get('trial')||0);
const goal=78, direct=trial>=2, paced=trial===1||trial===2;
const tag=name=>'ab'+trial+'_'+name;
const films={},videoEvents=[];
for(const name of ['playing','ended','error','pause','waiting']){
 document.addEventListener(name,e=>{
  const v=e.target,hero=v.closest?.('[data-admiral-homepage]');
  if(v.tagName!=='VIDEO'||!hero?.offsetWidth)return;
  const seq=hero.dataset.activeSequence;
  videoEvents.push([Math.round(performance.now()),seq,name,+v.currentTime.toFixed(2),v.readyState]);
  if(name==='ended'||name==='pause')films[seq]=Math.max(films[seq]||0,+v.currentTime.toFixed(2));
 },true);
}
document.addEventListener('timeupdate',e=>{
 const v=e.target,hero=v.closest?.('[data-admiral-homepage]');
 if(!hero?.offsetWidth || v.tagName!=='VIDEO')return;
 const seq=hero.dataset.activeSequence;
 films[seq]=Math.max(films[seq]||0,+v.currentTime.toFixed(2));
},true);
try{
  await send(tag('browser'),[navigator.userAgent,innerWidth,innerHeight,matchMedia('(prefers-reduced-motion: reduce)').matches]);
  const input=await wait('local fixture',()=>document.querySelector('#admiral-guest-gate input'));
  input.value='LOCAL_GUEST_VALUE';
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.closest('form').requestSubmit();
  if(!direct){
  await wait('opening',()=>!document.querySelector('#admiral-guest-gate')&&info().journeyInputReady==='true'&&info().homepageStage==='opening');
  const firstScroll=performance.now();
  let playing=0;
  document.addEventListener('playing',event=>{
    if(!playing&&event.target.closest?.('[data-admiral-homepage]')?.offsetWidth)playing=Math.round(performance.now()-firstScroll);
  },true);
  wheel();await sleep(380);await send(tag('start'),sample());
  await wait('first arrival',()=>info().homepageStage==='building',40000);await sleep(1250);
  await send(tag('play'),playing);
  wheel();await wait('cue',()=>root()?.querySelector('[data-seq3-garden-cue][data-visible="true"]'),40000);await sleep(750);
  wheel();}
  await wait('viewer',()=>info().homepageStage==='orbit'&&info().orbitState==='checkpoint',40000);

  const viewer=root(), d=viewer.dataset, entered=performance.now();
  const entry=sample();
  const cache=()=>new Set(d.orbitResidentFrames.split(',').filter(Boolean).map(Number));
  const rounded=()=>Math.round(performance.now()-entered);
  let readyAt=null;
  function checkReady(){
    if(readyAt===null&&+d.orbitBuffered===goal&&+d.orbitReady===120)readyAt=rounded();
  }
  checkReady();
  const readyObserver=new MutationObserver(checkReady);
  readyObserver.observe(viewer,{attributes:true,attributeFilter:['data-orbit-ready','data-orbit-buffered']});
  await send(tag('entry'),{entry,films,goal,paced,cap:d.orbitCacheLimit,blend:d.orbitFrameBlend});
  if(+d.orbitCacheLimit!==goal||!viewer.measureOrbit)throw Error('wrong variant '+d.orbitCacheLimit);
  async function lap(label,dir){
    const results=[];
    for(let n=0;n<8;n++){
      const arrow=await wait('arrow',()=>viewer.querySelector('[data-orbit-side-arrow="'+(dir>0?'next':'previous')+'"]:enabled'));
      const start=+d.orbitFrame,target=(start+dir*15+120)%120;
      const available=cache(), route=Array.from({length:15},(_,j)=>(start+dir*(j+1)+120)%120);
      const ready=route.filter(i=>available.has(i)).length;
      const painted=new Set(), t=performance.now();
      let ordered=true;
      let first=null,second=null,gap=0,last=t,raf=0,ticks=0,loading=false;
      const step=()=>{
        const now=performance.now();gap=Math.max(gap,now-last);last=now;ticks++;
        raf=requestAnimationFrame(step);
      };
      const record=()=>{
        const idx=+d.orbitFrameFrom;
        if(!route.includes(idx)||painted.has(idx))return;
        if(route[painted.size]!==idx)ordered=false;
        painted.add(idx);
        if(first===null)first=Math.round(performance.now()-t);
        else if(second===null)second=Math.round(performance.now()-t);
      };
      const observer=new MutationObserver(record);
      observer.observe(viewer,{attributes:true,attributeFilter:['data-orbit-frame-from']});
      raf=requestAnimationFrame(step);
      arrow.click();
      do{
        if(viewer.querySelector('[data-journey-loading="orbit"]'))loading=true;
        if(performance.now()-t>10000)throw Error('turn timeout '+n);
        await sleep(40);
      }while(d.orbitState!=='checkpoint'||+d.orbitFrame!==target);
      cancelAnimationFrame(raf);record();observer.disconnect();
      if(!painted.has(target)||document.hidden)throw Error('hidden or missing endpoint');
      results.push({start,buffer:available.size,ready,drawn:painted.size,ordered,first,second,gap:Math.round(gap),ticks,loading,ms:Math.round(performance.now()-t)});
    }
    await send(tag(label),results);
  }
  if(!direct)await lap('arrival',1);
  await wait('fully resident',()=>+d.orbitReady===120&&+d.orbitBuffered===goal,35000);
  await sleep(800);checkReady();readyObserver.disconnect();
  const sizes=viewer.measureOrbit();
  if(sizes.length!==goal||cache().size!==goal)throw Error('missing images');
  const bytes=sizes.reduce((a,[w,h])=>a+4*w*h,0);
  await send(tag('memory'),{readyAt,elapsed:rounded(),bytes,sizes:[...new Set(sizes.map(x=>x.join('x')))],count:sizes.length});
  await lap('forward',1);
  if(direct){
    await wait('restore',()=>+d.orbitBuffered===goal,20000);
    await sleep(800);
    await lap('reverse',-1);
  }
  if(trial===3)await send('complete',true);
  else location.replace('/?trial='+(trial+1)+(trial>=1?'#orbit':''));
}catch(e){
  await send('failure',[trial,String(e).slice(0,125),sample()]);
}
})();
"""


HERO = 'https://framerusercontent.com/sites/3toc9FBCJgdXRoG7j23Le2/L6v6b4hEOYijZnF5cKhGy0vB3-FXCAJn35QK-E-GFkY.BpvN9Ppy.mjs'
SHA = '1e9a0f7d26d260ad4a62086c70bee431df0c053c2a891843cf78cc8b2bbbba9c'

def log(name,data):
    print("OBS",name,json.dumps(data,ensure_ascii=True),flush=True)


def run(compare=True):
    # A separate test account only inside the in-memory loopback copy.
    # No production credentials, HTML, page screenshots or form data leave the runner.
    with urlopen(SITE,timeout=30) as f:
        data=f.read()
        html=data.decode()
        log('page',hashlib.sha256(data).hexdigest()[:14])
    pages={}
    modules={}
    if compare:
        assert HERO in html
        with urlopen(HERO,timeout=30) as f:
            module=f.read()
        if hashlib.sha256(module).hexdigest()!=SHA:
            raise ValueError('The checked bundle has changed')
        # Preserve the original dependency URLs when serving this one module locally.
        src=module.decode().replace('from"./','from"'+HERO.rsplit('/',1)[0]+'/')
        lead='Be.startSlope=1,Be.lead=!0'
        selector='let t=Be,n=ei((e-t.time)/t.duration,0,1)'
        tick='let t=Be;if(t.elapsed!==undefined){t.elapsed=ei(e-t.time,t.elapsed,t.elapsed+t.duration/20);t.time=e-t.elapsed}let n=ei((e-t.time)/t.duration,0,1)'
        assert src.count(lead)==1
        point='function at(e,n){t.dataset[e]'
        assert src.count(selector)==1 and src.count(point)==1
        src=src.replace(point,';t.measureOrbit=()=>[...N.values()].map(v=>[v.width,v.height]);'+point)
        modules['/base.mjs']=src.encode()
        modules['/paced.mjs']=src.replace(lead,lead+',Rt.length&&(Be.elapsed=0)').replace(selector,tick).encode()
    for trial in range(4 if compare else 1):
        key=secrets.token_hex(8)
        doc,n=re.subn(r'const digest = "[a-f0-9]{64}";', 'const digest = "'+hashlib.sha256(key.encode()).hexdigest()+'";',html)
        assert n==1 and 'admiralFirstFlight' in doc
        if compare:
            target='/paced.mjs' if trial in (1,2) else '/base.mjs'
            mapping=json.dumps({'imports':{HERO:target}})
            doc=doc.replace('<head>','<head><script type="importmap">'+mapping+'</script>',1)
            doc=doc.replace('href="'+HERO+'"','href="'+target+'"')
        test=(COMPARE if compare else CHECK).replace('LOCAL_GUEST_VALUE',key)
        path='/' if not trial else '/?trial='+str(trial)
        pages[path]=doc.replace('</body>','<script>'+test+'</script></body>',1).encode()
    done=threading.Event()
    opened=threading.Event()
    passed=False
    class Page(BaseHTTPRequestHandler):
        def do_POST(self):
            nonlocal passed
            size=int(self.headers.get('Content-Length',0))
            if self.path!='/observations' or self.headers.get('Origin')!=base or not 1<=size<=2000:
                self.send_error(400)
                return
            name,value=json.loads(self.rfile.read(size))
            log(name,value)
            self.send_response(204)
            self.end_headers()
            if name in ('failure','complete'):
                passed=name=='complete' and value is True
                done.set()
        def do_GET(self):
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
        subprocess.run(['open','-a','Safari',base+'/'],check=True)
        if not opened.wait(28):
            raise TimeoutError('Safari did not request the page')
        if not done.wait(330 if compare else 145):
            raise TimeoutError('No completion message from the local Safari fixture')
        local.shutdown()
        assert passed, 'Failed Safari check'


if __name__=='__main__':
    run()
