const rendered = e => !!e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden";
const find = (sel, scope=document) => [...(scope?.querySelectorAll(sel)||[])].find(rendered);
const rect = e => {
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return {top:r.top,bottom:r.bottom,width:r.width,height:r.height,documentTop:r.top+scrollY,documentBottom:r.bottom+scrollY};
};
const hero = find("[data-admiral-homepage]");
const article = find('[data-framer-name="Helyszín, kert és műszaki adatok"]');
const infographic = find(".ap-infographic",article);
const heading = find("h2,h3",infographic) || find("h2,h3,p",article);
const card = find(".orbit-studio-mobile-panel",hero);
const studio = find('[data-orbit-studio][data-active="true"]',hero);
const c = find("[data-orbit-render-canvas]",hero);
const gate = document.querySelector("#admiral-guest-gate");
const h=rect(hero), a=rect(article), t=rect(heading), k=rect(card), i=rect(infographic), cam=rect(c);
const v=visualViewport, lower=v.offsetTop+v.height, round=x=>Math.round(x*100)/100;
if(!window.iosLayoutAudit){
    const records={events:[],films:{},viewports:[]};
    window.iosLayoutAudit=records;
    for(const name of ["touchstart","touchend","touchcancel"]){
        window.addEventListener(name,e=>{
            records.events.push([e.type,e.isTrusted,Math.round(performance.now()),Math.round(scrollY)]);
            records.events.splice(0,Math.max(0,records.events.length-100));
        },{capture:true,passive:true});
    }
    const frame=()=>{
        const root=[...document.querySelectorAll("[data-admiral-homepage]")].find(rendered);
        if(!root)return;
        for(const e of root.querySelectorAll("video")){
            const src=(e.currentSrc||e.src||"").split("#")[0].split("?")[0].split("/").pop();
            if(!src||!e.videoWidth||e.currentTime<=0)continue;
            const film=records.films[src] ||= {maxTime:0,width:e.videoWidth,height:e.videoHeight};
            film.maxTime=Math.max(film.maxTime,e.currentTime);
            if (!records.seq03 && /seq3|seq-?0?3/i.test(src) && !e.paused && e.currentTime<2.7) {
                const bounds=rect(root),next=rect(find('[data-framer-name="Helyszín, kert és műszaki adatok"]'));
                const v=visualViewport;
                records.seq03={time:e.currentTime,stage:root.dataset.homepageStage,root:bounds,next,viewport:{height:v.height,top:v.offsetTop}};
                fetch("/qa-telemetry",{method:"POST",body:JSON.stringify({event:"sequence-three-playing"})}).catch(()=>{});
            }
        }
    };
    setInterval(frame,120);
    visualViewport.addEventListener("resize",()=>{
        const list=records.viewports;
        if(list.length<120)list.push([Math.round(performance.now()),round(visualViewport.height),Math.round(scrollY)]);
    },{passive:true});
}
const audit=window.iosLayoutAudit;
return {
    origin:location.origin,path:location.pathname,ua:navigator.userAgent,stage:hero?.dataset.homepageStage,
    sequence:hero?.dataset.activeSequence,gate:!!gate,body:getComputedStyle(document.body).position,
    ready:hero?.dataset.journeyInputReady, mask:hero?.dataset.orbitMaskState,orbit:hero?.dataset.orbitState,frame:hero?.dataset.orbitFrame,
    cue:find('[data-phone-journey-cue="garden"]',hero)?.getAttribute("data-phone-journey-cue")||null,
    painted:!!(c?.hasAttribute("data-orbit-painted")||[...(hero?.querySelectorAll("[data-orbit-dom-scene] img,[data-orbit-image-fallback]")||[])].some(x=>rendered(x)&&x.complete&&x.naturalWidth>1)),
    scrollY,documentHeight:document.scrollingElement.scrollHeight,viewport:{width:v.width,height:v.height,top:v.offsetTop,bottom:lower,scale:v.scale,pageTop:v.pageTop},
    screen:[screen.width,screen.height], inner:[innerWidth,innerHeight], hero:h,article:a,firstInfographic:i,firstTitle:t,card:k,camera:cam,studio:rect(studio),
    title:heading?.textContent.slice(0,60),gap:a&&h?round(a.top-h.bottom):null,articleToTitle:a&&t?round(t.top-a.top):null,
    cardToInfographic:k&&i?round(i.top-k.bottom):null,cardToTitle:k&&t?round(t.top-k.bottom):null,
    topCrop:h?round(Math.max(0,v.offsetTop-h.top)):null,bottomUncovered:h?round(Math.max(0,lower-h.bottom)):null,
    visibleArticle:a?round(Math.max(0,lower-Math.max(v.offsetTop,a.top))):null,
    scene:rect(find("[data-flight-media]",hero)),cardBottomGap:k?round(lower-k.bottom):null,
    trustedTouches:audit.events.slice(-12),films:audit.films,seq03Playback:audit.seq03,viewportEvents:audit.viewports.slice(-25),
};
