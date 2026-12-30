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

# Insert before the app starts. Only the two exact inventory requests are mocked,
# once each. The app must schedule the next GET itself and render the real data.
FAULT = r"""
(()=>{
  const list=location.pathname==='/listview-draft';
  const file=list?'apartment-details.json':'apartments.json';
  const sources=[
    'https://raw.githubusercontent.com/UnbuiltMarket/admiral-park/main/data/public/'+file,
    'https://cdn.jsdelivr.net/gh/UnbuiltMarket/admiral-park@main/data/public/'+file
  ];
  const trace=window.qa429={calls:[],ids:[],delay:6};
  const real=window.fetch.bind(window),seen=new Set();
  window.fetch=async (input,init)=>{
    const u=new URL(input.url||input,location.href);
    const i=sources.indexOf(u.origin+u.pathname);
    if(i<0||(init?.method||input.method||'GET')!=='GET')return real(input,init);
    const call={source:i?'mirror':'primary',at:Math.round(performance.now())};
    trace.calls.push(call);
    if(!seen.has(i)){
      seen.add(i);call.status=429;call.synthetic=true;
      return new Response('Too Many Requests',{status:429,headers:{'Retry-After':String(trace.delay),'Cache-Control':'no-store'}});
    }
    const result=await real(input,init);
    call.status=result.status;
    if(result.ok)result.clone().json().then(data=>{
      trace.ids=[...new Set(data.apartments.map(a=>a.id).filter(Boolean))].sort();
    }).catch(()=>{call.invalid=true});
    return result;
  };
})();
"""

RECOVERY = r"""
(async()=>{
  const send=(name,value)=>fetch('/observations',{method:'POST',body:JSON.stringify([name,value])});
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const trace=window.qa429,list=location.pathname==='/listview-draft',ticks=[];
  const now=()=>Math.round(performance.now());
  function visible(el){
    const box=el.getBoundingClientRect();
    if(!box.width||!box.height)return false;
    for(let n=el;n;n=n.parentElement||n.getRootNode()?.host){
      const style=getComputedStyle(n);
      if(style.visibility!=='visible'||style.opacity==='0')return false;
    }
    return true;
  }
  function scopes(){
    const roots=[document];
    for(const root of roots)for(const e of root.querySelectorAll('*'))if(e.shadowRoot)roots.push(e.shadowRoot);
    return roots;
  }
  try{
    const t0=now();
    while(!document.querySelector('#admiral-guest-gate input')&&now()-t0<20000)await sleep(75);
    const input=document.querySelector('#admiral-guest-gate input');
    input.value='LOCAL_GUEST_VALUE';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.closest('form').requestSubmit();
    // Observe only. In particular, do not click a retry button or reload.
    let ready=false,count=0,plan=null;
    const start=now();
    do{
      const roots=scopes();
      const all=selector=>roots.flatMap(root=>Array.from(root.querySelectorAll(selector)));
      const timer=all('[role="timer"],#feed-wait,button:disabled').find(el=>/Automatikus újrapróbálkozás \d+ mp múlva\./i.test(el.textContent)&&visible(el));
      const text=timer?.textContent.trim();
      if(text&&ticks.at(-1)?.text!==text)ticks.push({at:now(),text});
      if(list){
        const ids=all('[data-unit]').map(el=>el.dataset.unit).sort();
        count=ids.length;
        ready=ids.length===69&&ids.every((id,i)=>id===trace.ids[i]);
      }else{
        const counter=all('[data-orbit-filter-count]').find(visible);
        count=parseInt(counter?.textContent||'0',10);
        const pic=all('[data-orbit-floorplan]').find(el=>visible(el)&&el.complete&&el.naturalWidth);
        if(pic)plan={alt:pic.alt,width:pic.naturalWidth,height:pic.naturalHeight,format:pic.currentSrc.split('?')[0].split('.').pop()};
        ready=count===69&&plan&&trace.ids.some(id=>plan.alt.includes(id));
      }
      if(ready&&trace.ids.length===69&&!timer)break;
      ready=false;
      await sleep(175);
    }while(now()-start<37000);
    const calls=trace.calls,success=calls.find(c=>c.status===200),initial=calls.filter(c=>c.synthetic);
    const result={delay:trace.delay,calls:calls.slice(0,8),ticks:ticks.slice(0,8),ids:trace.ids.length,count,plan,ready,at:now()};
    await send('recovery',result);
    if(initial.length!==2||!success||calls.slice(0,2).some(c=>!c.synthetic))throw Error('Missing 429 or real 200');
    if(calls.some(c=>!c.synthetic&&c.at<initial.find(a=>a.source===c.source).at+1000*trace.delay-75))throw Error('Retry before cooldown');
    if(ticks.length<2)throw Error('Countdown did not advance');
    if(!ready||document.hidden)throw Error('Inventory did not recover automatically');
    await send('complete',true);
  }catch(error){await send('failure',[String(error).slice(0,125),trace?.calls.slice(0,7),ticks.slice(0,6)]);}
})();
"""


import sys
COOKIE = sys.argv[1] if __name__=='__main__' and len(sys.argv)>1 else 'https://framerusercontent.com/assets/y7FeFe6DVAkLZECUz3EYNuU2Bo.pdf'
ABOUT = '/bemutato-draft'
PRIVACY = '/adatkezelesitajekoztato'

def probe(kind,gated):
    return (LAYOUT.replace('KIND_NAME',json.dumps(kind)).replace('HAS_GATE',json.dumps(gated))
            .replace('EXPECTED_COOKIE',json.dumps(COOKIE).replace('<',r'\u003c')))

LAYOUT = r"""
(async()=>{
  const send=(name,value)=>fetch('/observations',{method:'POST',body:JSON.stringify([name,value])});
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const wait=async(label,get,limit=25000)=>{
    const start=performance.now();
    do{const v=get();if(v)return v;await sleep(125)}while(performance.now()-start<limit);
    throw Error(label);
  };
  const rect=e=>{if(!e)return null;const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round)};
  function shown(e){
    if(!e||!e.getBoundingClientRect().width||!e.getBoundingClientRect().height)return false;
    for(let n=e;n;n=n.parentElement){
      const style=getComputedStyle(n);
      if(style.visibility!=='visible'||style.opacity==='0')return false;
    }
    return true;
  }
  const visible=s=>[...document.querySelectorAll(s)].filter(shown);
  const viewport=()=>[innerWidth,innerHeight,document.documentElement.scrollWidth];
  const mobile=false,kind=KIND_NAME;
  const destination=a=>{
    const url=new URL(a.getAttribute('href'),location.href);
    if(url.origin===location.origin)return new URL(url.pathname+url.search+url.hash,'https://admiralpark.hu/').href;
    return url.href;
  };
  const hit=(el,r)=>el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  try{
    if(HAS_GATE){
      const input=await wait('guest screen',()=>document.querySelector('#admiral-guest-gate input'));
      input.value='LOCAL_GUEST_VALUE';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.closest('form').requestSubmit();
      await wait('guest entry',()=>!document.querySelector('#admiral-guest-gate'));
    }
    await document.fonts.ready;
    await sleep(900);

    if(kind==='about'){
      if(mobile)await wait('portrait about',()=>innerHeight>innerWidth);
      await wait('about contact',()=>visible('a[href*="contact-page-draft"]').length>=2);
      await sleep(1200);
      for(const ms of [2200,800]){
        scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
        await sleep(ms);
      }
      const cta=visible('a[href*="contact-page-draft"]').filter(a=>/Kapcsolatfelvétel/i.test(a.innerText))
        .sort((a,b)=>b.getBoundingClientRect().top-a.getBoundingClientRect().top)[0];
      const b=cta.getBoundingClientRect();
      const samples=[.25,.5,.75].map(y=>cta.contains(document.elementFromPoint(b.left+b.width/2,b.top+y*b.height)));
      const remaining=Math.round(document.documentElement.scrollHeight-innerHeight-scrollY);
      const ok=!document.hidden&&remaining<=3&&b.width>175&&b.top>=0&&b.bottom<=innerHeight+1&&samples.every(Boolean);
      await send('footer',{viewport:viewport(),box:rect(cta),remaining,samples,href:destination(cta),ok});
      if(!ok)throw Error('footer contact hit test');
    }
    if(kind==='privacy'){
      const expected=EXPECTED_COOKIE;
      const link=await wait('cookie notice link',()=>visible('a[href]').find(e=>/Sütikezelési\s+Tájékoztató/i.test(e.innerText)));
      link.scrollIntoView({block:'center',behavior:'instant'});
      await sleep(800);
      const href=destination(link);
      const tappable=[...link.getClientRects()].some(r=>r.width>0&&r.height>0&&hit(link,r));
      const ok=!document.hidden&&tappable&&href===new URL(expected,'https://admiralpark.hu/').href;
      await send('cookie',{viewport:viewport(),box:rect(link),label:link.innerText.trim(),href,tappable,ok});
      if(!ok)throw Error('cookie notice destination or hit target');
    }
    await send('complete',true);
  }catch(error){await send('failure',[kind,String(error).slice(0,125),viewport()]);}
})();
"""

def log(name,data):
    print("OBS",name,json.dumps(data,ensure_ascii=True),flush=True)


def run(kind, path, uri):
    # A separate test account only inside the in-memory loopback copy.
    # No production credentials, HTML, page screenshots or form data leave the runner.
    prefix='' if kind=='smoke' else kind+'_'
    with urlopen(SITE+path.lstrip('/'),timeout=30) as f:
        data=f.read()
        html=data.decode()
        log(prefix+'page',hashlib.sha256(data).hexdigest()[:14])
    key=secrets.token_hex(8)
    html,n=re.subn(r'const digest = "[a-f0-9]{64}";', 'const digest = "'+hashlib.sha256(key.encode()).hexdigest()+'";',html)
    assert n==1 or (kind=='privacy' and n==0)
    test=CHECK
    if kind in ('about','privacy'):
        test=probe(kind,n==1)
    elif kind!='smoke':
        assert '<head>' in html
        html=html.replace('<head>','<head><script>'+FAULT+'</script>',1)
        test=RECOVERY
    html=html.replace('</body>','<script>'+test.replace('LOCAL_GUEST_VALUE',key)+'</script></body>',1)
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
            log(prefix+name,value)
            self.send_response(204)
            self.end_headers()
            if name in ('failure','complete'):
                passed=name=='complete' and value is True
                done.set()
        def do_GET(self):
            if self.path!=path:
                self.send_error(404)
                return
            opened.set()
            log(prefix+'application',self.headers.get('User-Agent','')[:150])
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(html.encode())
        def log_message(self,*args):
            pass
    with ThreadingHTTPServer(('127.0.0.1',0),Page) as local:
        threading.Thread(target=local.serve_forever,daemon=True).start()
        base='http://127.0.0.1:%s'%local.server_port
        subprocess.run(['open','-a','Safari',base+uri],check=True)
        if not opened.wait(28):
            raise TimeoutError('Safari did not request the page')
        if not done.wait(150 if kind=='smoke' else 90):
            raise TimeoutError('No completion message from the local Safari fixture')
        local.shutdown()
        return passed


if __name__=='__main__':
    results={}
    for kind,path,uri in [('smoke','/','/'),('orbit','/','/#orbit'),('list','/listview-draft','/listview-draft'),
                          ('about',ABOUT,ABOUT),('privacy',PRIVACY,PRIVACY)]:
        try:
            results[kind]=run(kind,path,uri)
        except Exception as error:
            log(kind+'_error',str(error)[:150])
            results[kind]=False
    log('summary',results)
    assert all(results.values()), 'Safari QA incomplete'

