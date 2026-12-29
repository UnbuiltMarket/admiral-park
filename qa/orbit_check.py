"""Run Safari against the current homepage with an isolated, temporary test guest."""
import hashlib
import json
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from test_safari import Safari, GATE_INPUT, delivered

SITE = 'https://admiralpark.hu/'
ROOT = """const r=[...document.querySelectorAll('[data-admiral-homepage]')].find(x=>x.offsetWidth);
const d=r?.dataset||{};"""
class MacSafari(Safari):
    @staticmethod
    def http(method,route,body=None):
        if route!='/session' or method!='POST':
            return Safari.http(method,route,body)
        req=Request('http://127.0.0.1:4444/session',json.dumps(body).encode(),{'Content-Type':'application/json'})
        for attempt in range(2):
            try:
                with urlopen(req,timeout=95) as response:
                    return json.load(response)['value']
            except HTTPError as exc:
                msg=json.load(exc)['value']
                log("startup",[exc.code,msg.get('error'),str(msg.get('message',''))[:260]])
                if attempt:
                    raise
                time.sleep(3)


s = MacSafari()


def log(name, data):
    print("OBS", name, json.dumps(data, ensure_ascii=True), flush=True)


def snapshot():
    return s.js(ROOT + """
        const plan=r?.querySelector('[data-orbit-floorplan]');
        const preview=plan?.naturalWidth ? [plan.alt,plan.naturalWidth,plan.currentSrc.split('.').pop().split('?')[0]]:null;
        const arrow=r?.querySelector('[data-orbit-side-arrow="next"]');
        const video=r?.querySelector('[data-admiral-hero-video]');
        return {stage:d.homepageStage,state:d.orbitState,frame:+d.orbitFrame,downloaded:+d.orbitReady,
            decoded:+d.orbitBuffered,art:d.orbitBeautySurface,mask:d.orbitMaskState,
            hovered:d.orbitMaskHovered,preview,loader:!!r?.querySelector('[data-journey-loading]'),
            t:Math.round(performance.now()),video:video?.currentTime,arrow:!!arrow?.offsetWidth};
    """)


def pointer(actions):
    s.command('/actions', {'actions':[{'type':'pointer','id':'mouse','parameters':{'pointerType':'mouse'},'actions':actions}]})


def move(x, y, duration=55):
    return {'type':'pointerMove','origin':'viewport','duration':duration,'x':round(x),'y':round(y)}


down = {'type':'pointerDown','button':0}
up = {'type':'pointerUp','button':0}


def rectangle():
    return s.js(ROOT+"""const box=r.querySelector('[data-orbit-render-canvas]').getBoundingClientRect();
        return [box.x,box.y,box.width,box.height];""")


def parked(frame):
    return s.wait('camera '+str(frame), lambda: s.js(ROOT+"return d.orbitState==='checkpoint' && +d.orbitFrame===arguments[0]", frame), 20)


def turn(frame):
    s.wait('turn control', lambda:s.js(ROOT+"""
        const el=r?.querySelector('[data-orbit-side-arrow="next"]');
        return !!el?.offsetWidth && !el.disabled;
    """),12)
    x,y=s.js(ROOT+"""const b=r.querySelector('[data-orbit-side-arrow="next"]').getBoundingClientRect();
        return [b.x+b.width/2,b.y+b.height/2];""")
    pointer([move(x,y),down,up])
    start=time.monotonic()
    time.sleep(.35)
    early=snapshot()
    parked(frame)
    log('turn', [frame,early.get('frame'),early.get('loader'), round(1000*(time.monotonic()-start)),snapshot().get('downloaded')])


def inspect():
    start=snapshot()
    x,y,w,h=rectangle()
    pointer([move(x+w*.73,y+h*.43),down]+[move(x+w*(.73-i*.026),y+h*.43,39) for i in range(1,16)]+[up])
    time.sleep(.2)
    s.wait('settled', lambda: s.js(ROOT+"return d.orbitState==='checkpoint'"), 15)
    end=snapshot()
    log('drag', [start['frame'],end['frame']])
    assert end['frame']!=start['frame'], 'drag did not move'
    time.sleep(.65)
    x,y,w,h=rectangle()
    ids=set()
    for u,v in ((.28,.48),(.54,.32),(.7,.45),(.52,.55),(.34,.34),(.65,.24),(.45,.42),(.425,.287)):
        pointer([move(x+w*u,y+h*v)])
        time.sleep(.53)
        q=snapshot()
        target=q.get('hovered')
        if not target or target in ids:
            continue
        if not q.get('preview') or not q['preview'][0].startswith(target):
            time.sleep(2)
            q=snapshot()
        if q.get('preview') and q['preview'][0].startswith(target):
            ids.add(target)
            log('hover',[target,q['preview']])
        if len(ids)>=2:
            break
    assert len(ids)>=2, 'two distinct hovered units with matching plans required'
    preview=s.js(ROOT+"return r.querySelector('[data-orbit-floorplan]').currentSrc")
    pointer([down,up])
    plan=s.wait('apartment card',lambda:s.js("""
        for(const e of document.querySelectorAll('*')){
            const p=e.shadowRoot?.querySelector('img[data-detail-image="plan"]');
            if(p?.naturalWidth && p.getBoundingClientRect().width) return [p.alt,p.naturalWidth,p.naturalHeight,
               p.currentSrc.split('.').pop().split('?')[0],
               e.closest('[data-orbit-detail-card]')?.dataset.apartmentId === arguments[0],
               p.currentSrc === arguments[1]];
        } return null;
    """,target,preview),16)
    log('card',[target,plan])
    assert plan[4] and plan[5], 'apartment or plan mismatch'


def journey():
    s.until('opening', lambda a:a['inputReady'] and not a['locked'] and a.get('stage')=='opening', 30)
    log('viewport',s.js("return [innerWidth,innerHeight,devicePixelRatio,matchMedia('(prefers-reduced-motion: reduce)').matches]"))
    s.wheel(250)
    time.sleep(.38)
    log('first-scroll',snapshot())
    delivered(s.inputs(),250)
    s.until('building',lambda a:a.get('stage')=='building',45)
    time.sleep(1.05)
    s.wheel(260)
    s.until('garden cue',lambda a:a['cue'],45)
    time.sleep(.6)
    s.wheel(260)
    s.until('viewer',lambda a:a.get('stage')=='orbit',45)
    parked(0)
    log('entry',snapshot())
    films=s.audit()['films']
    log('films',{k:[v['playing'],round(v['max'],2),v['error']] for k,v in films.items()})
    turn(15)
    time.sleep(3)
    log('rest',snapshot())
    for i in range(2,9):
        turn(15*i%120)
    log('lap',snapshot())
    inspect()
    assert all(films.get(k,{}).get('max',0)>.35 for k in ('SEQ_01','SEQ_02','SEQ_03')), 'film playback'
    q=snapshot()
    assert q['downloaded']==120 and 0 < q['decoded'] <= 31, 'movement buffer size'


def run():
    # A separate test account only inside the in-memory loopback copy.
    # No production credentials, HTML, page screenshots or form data leave the runner.
    with urlopen(SITE,timeout=30) as f:
        data=f.read()
        html=data.decode()
        log('page',hashlib.sha256(data).hexdigest()[:14])
    key=secrets.token_hex(8)
    html,n=re.subn(r'const digest = "[a-f0-9]{64}";', 'const digest = "'+hashlib.sha256(key.encode()).hexdigest()+'";',html)
    assert n==1 and 'admiralFirstFlight' in html
    class Page(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path!='/':
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type','text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(html.encode())
        def log_message(self,*args):
            pass
    with ThreadingHTTPServer(('127.0.0.1',0),Page) as local:
        threading.Thread(target=local.serve_forever,daemon=True).start()
        log('browser',s.start())
        s.open('http://127.0.0.1:%s/'%local.server_port)
        s.wait('test guest',lambda:s.js("return !!document.querySelector(arguments[0])",GATE_INPUT),20)
        field=s.command('/element',{'using':'css selector','value':GATE_INPUT})['element-6066-11e4-a52e-4f735466cecf']
        s.command('/element/'+field+'/value',{'text':key})
        s.command('/element/'+field+'/value',{'text':'\ue007'})
        journey()
        local.shutdown()


if __name__=='__main__':
    try:
        run()
    except Exception:
        if s.session:
            log('failure',snapshot())
        raise
    finally:
        if s.session:
            s.command('',method='DELETE')
