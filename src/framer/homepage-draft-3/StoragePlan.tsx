type Box = [number, number, number, number]
type Point = [number, number]
type Building = "A" | "B" | "C"
type Plan = { id: string; label: string; viewBox: Box; views?: Partial<Record<Building, Box>>; imageUrl?: string }
type Unit = { id: string; areaM2: number }
type Shape = { id: string; plan: string; zone: Building; points: Point[]; label?: Point }
type Options = { inventoryUrl: string; geometryUrl?: string; backgroundUrl: string; contactUrl: string; onBack: () => void; signal: AbortSignal }

const svgNs = "http://www.w3.org/2000/svg"
const formatArea = new Intl.NumberFormat("hu-HU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const buildings: Building[] = ["A", "B", "C"]
const styles = `
[data-storage-plan]{--ink:#15394a;--blue:#19577e;--muted:#4b6470;--rule:#c9d8de;display:block;min-width:0;color:var(--ink);font:500 15px/1.45 Montserrat,Arial,sans-serif;text-align:left;color-scheme:light}
[data-storage-plan] *,[data-storage-plan] *::before,[data-storage-plan] *::after{box-sizing:border-box}
[data-storage-plan] [hidden]{display:none!important}
[data-storage-plan] :is(h2,h3,p,fieldset){margin:0}
[data-storage-plan] :is(button,input,select,a){font:600 14px/1.3 Montserrat,Arial,sans-serif;color:var(--ink)}
[data-storage-plan] :is(button,select){min-height:42px;border:1px solid var(--rule);border-radius:8px;background:white;padding:7px 12px;cursor:pointer}
[data-storage-plan] :is(button,select):hover{border-color:var(--blue)}
[data-storage-plan] :is(button,input,select,a):focus-visible{outline:3px solid #1674aa;outline-offset:2px}
[data-storage-plan] button[aria-pressed=true],[data-storage-plan] .st-contact{background:var(--blue);border-color:var(--blue);color:white}
[data-storage-plan] .st-head,[data-storage-plan] .st-tools,[data-storage-plan] .st-levels,[data-storage-plan] .st-zones,[data-storage-plan] .st-range{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
[data-storage-plan] .st-head{justify-content:space-between;margin-bottom:16px;gap:8px}
[data-storage-plan] h2{color:var(--ink);font:600 clamp(24px,3vw,36px)/1.14 Montserrat,Arial,sans-serif;letter-spacing:-.04em}
[data-storage-plan] h2:focus{outline:none}
[data-storage-plan] .st-filters{display:flex;align-items:end;gap:12px 24px;flex-wrap:wrap;padding:13px 15px;margin-bottom:12px;border:1px solid var(--rule);border-radius:12px;background:#eef4f6}
[data-storage-plan] fieldset{border:0;padding:0;min-width:0}
[data-storage-plan] legend,[data-storage-plan] .st-picker-label{font-size:12px;color:var(--muted);font-weight:600;display:block;padding:0;margin:0 0 5px}
[data-storage-plan] .st-range label{display:flex;align-items:center;gap:4px;padding:0 8px;background:white;border:1px solid var(--rule);border-radius:7px;color:var(--muted);font-size:12px}
[data-storage-plan] .st-range label:focus-within{outline:2px solid #1674aa}
[data-storage-plan] .st-range input{padding:0;width:5.7ch;height:40px;border:0;background:white;outline:none;font-size:16px}
[data-storage-plan] .st-reset{border:0;background:transparent;color:var(--blue);text-decoration:underline;text-underline-offset:3px;padding:4px}
[data-storage-plan] .st-reset:disabled{color:#60747d;text-decoration:none;cursor:default}
[data-storage-plan] .st-invalid{width:100%;font-size:13px;color:#963833}
[data-storage-plan] .st-tools{align-items:end;gap:8px 18px;margin:0 0 10px}
[data-storage-plan] .st-picker select{min-width:145px}
[data-storage-plan] .st-count{margin-left:auto;align-self:center;white-space:nowrap;font-size:13px;font-weight:600;color:var(--muted)}
[data-storage-plan] .st-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(210px,250px);gap:14px;align-items:start}
[data-storage-plan] .st-viewport{position:relative;min-width:0;overflow:hidden;border:1px solid var(--rule);border-radius:12px;background:#f7f9f8}
[data-storage-plan] .st-scroll{width:100%;overflow:auto;height:clamp(335px,51svh,580px);touch-action:pan-x pan-y pinch-zoom;scrollbar-color:#91a5aa #eff4f4}
[data-storage-plan] .st-sheet{display:grid;place-items:center;min-height:100%;width:max-content;min-width:100%}
[data-storage-plan] .st-map{display:block;max-width:none;overflow:hidden}
[data-storage-plan] .st-unit{cursor:pointer;outline:none}
[data-storage-plan] .st-unit polygon{fill:#4c879a;fill-opacity:.48;stroke:#305c6a;stroke-width:1;vector-effect:non-scaling-stroke}
[data-storage-plan] .st-unit:is([aria-pressed=true],[data-pointed],:focus-visible) polygon{fill:#78c6f0;fill-opacity:.9;stroke:#0c557b;stroke-width:2}
[data-storage-plan] .st-unit text{text-anchor:middle;dominant-baseline:central;font-family:Montserrat,Arial,sans-serif;font-weight:700;fill:#123749;paint-order:stroke;stroke:white;stroke-width:2px;stroke-linejoin:round;pointer-events:none}
[data-storage-plan] .st-unit[aria-disabled=true]{opacity:.16;pointer-events:none}
[data-storage-plan] .st-card{padding:18px;border:1px solid var(--rule);border-top:3px solid #265d7a;border-radius:12px;background:#f1f6f8}
[data-storage-plan] .st-card h3{margin:0;color:var(--ink);font:600 clamp(20px,2.1vw,27px)/1.2 Montserrat,Arial,sans-serif;letter-spacing:-.02em}
[data-storage-plan] .st-sector,[data-storage-plan] .st-hint{margin:0 0 5px;color:var(--muted);font-size:13px}
[data-storage-plan] .st-card p{color:var(--muted);font-size:14px;margin:8px 0}
[data-storage-plan] .st-card dl{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:12px 0;margin:12px 0 0;border-top:1px solid var(--rule)}
[data-storage-plan] .st-card dt{color:var(--muted);font-size:13px}
[data-storage-plan] .st-card dd{margin:0;font:600 19px/1.3 Montserrat,Arial,sans-serif}
[data-storage-plan] a.st-contact{display:inline-flex;align-items:center;justify-content:center;min-height:42px;width:100%;max-width:300px;border-radius:8px;text-decoration:none}
[data-storage-plan] .st-message{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#eef4f7;color:var(--ink);font-size:13px;border-radius:8px}
[data-storage-plan] .st-img-status{position:absolute;inset:8px auto auto 8px;z-index:1;max-width:calc(100% - 16px)}
[data-storage-plan] .st-hint{margin:6px 0 0}
[data-storage-plan] .st-level-short{display:none}
@media(max-width:860px){[data-storage-plan] .st-body{grid-template-columns:minmax(0,1fr)}[data-storage-plan] .st-scroll{height:clamp(210px,42vw,360px)}[data-storage-plan][data-close=true] .st-scroll{height:clamp(230px,36svh,390px)}[data-storage-plan] .st-card{padding:12px 15px}}
@media(max-width:550px){[data-storage-plan] .st-level-short{display:inline}[data-storage-plan] .st-level-long{display:none}}
@media(max-width:550px){[data-storage-plan] .st-head{margin-bottom:10px}[data-storage-plan] :is(button,select){font-size:13px;padding:6px 9px}[data-storage-plan] .st-filters{padding:9px 10px;gap:8px 12px}[data-storage-plan] .st-tools{gap:7px 10px}[data-storage-plan] .st-count{font-size:12px}}
`

function bounds(points: Point[]): Box {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1])
    const x = Math.min(...xs), y = Math.min(...ys)
    return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]
}
function bound(text: string): number | null {
    const value = text.trim().replace(",", ".")
    if (!value) return null
    return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
}

export function mountStoragePlan(panel: HTMLElement, options: Options) {
    const { signal } = options
    if (signal.aborted || panel.querySelector("[data-storage-plan]")) return
    const doc = panel.ownerDocument, win = doc.defaultView || window
    const root = doc.createElement("section")
    root.dataset.storagePlan = ""
    root.setAttribute("aria-label", "Tárolók alaprajza")
    root.innerHTML = `
      <header class="st-head"><h2 tabindex="-1" data-storage-heading>Tárolók</h2><button type="button" data-storage-back>← Vissza a listához</button></header>
      <div class="st-message st-load" role="status"><span>Tárolók betöltése…</span><button type="button" hidden>Újrapróbálás</button></div>
      <div class="st-main" hidden>
        <div class="st-filters">
          <fieldset><legend>Szint és épület</legend><div class="st-levels"></div></fieldset>
          <fieldset><legend>Terület (m²)</legend><div class="st-range"><label>Min. <input data-storage-area-min aria-label="Minimális alapterület (m²)" type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label>–<label>Max. <input data-storage-area-max aria-label="Maximális alapterület (m²)" type="text" inputmode="decimal" maxlength="10" autocomplete="off"></label></div></fieldset>
          <button type="button" class="st-reset" data-storage-reset disabled>Szűrők törlése</button>
          <p class="st-invalid" role="status" hidden></p>
        </div>
        <div class="st-tools">
          <div class="st-zones" role="group" aria-label="Épületrész"></div>
          <label class="st-picker"><span class="st-picker-label">Tárolószám · összes szint</span><select data-storage-picker><option value="">Válasszon…</option></select></label>
          <span class="st-count" data-storage-count role="status"></span>
        </div>
        <div class="st-body">
          <div style="min-width:0"><div class="st-viewport"><div class="st-message st-img-status" role="status" hidden><span></span><button type="button" hidden>Újrapróbálás</button></div>
            <div class="st-scroll" data-storage-scroll><div class="st-sheet"><svg class="st-map" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Tárolók az alaprajzon"></svg></div></div>
          </div><p class="st-hint" hidden>Az alaprajz görgetéssel mozgatható.</p></div>
          <aside class="st-card" data-storage-details><div class="st-sector" hidden></div><h3 data-storage-detail-id>Válasszon tárolót</h3>
            <p class="st-empty">Válasszon tárolót az alaprajzon vagy a listából.</p>
            <div class="st-record" hidden><dl><dt>Mért alapterület</dt><dd data-storage-area></dd></dl><a class="st-contact">Érdeklődöm</a></div>
          </aside>
        </div>
      </div>`
    const style = doc.createElement("style")
    style.textContent = styles
    root.prepend(style)
    panel.append(root)
    const find = <T extends Element,>(sel: string) => root.querySelector<T>(sel)!
    const svg = <K extends keyof SVGElementTagNameMap,>(tag: K) => doc.createElementNS(svgNs, tag)
    const map = find<SVGSVGElement>(".st-map"), scroll = find<HTMLElement>(".st-scroll")
    const picker = find<HTMLSelectElement>("[data-storage-picker]")
    const minimum = find<HTMLInputElement>("[data-storage-area-min]"), maximum = find<HTMLInputElement>("[data-storage-area-max]")
    const reset = find<HTMLButtonElement>(".st-reset"), invalid = find<HTMLElement>(".st-invalid")
    const count = find<HTMLElement>(".st-count"), empty = find<HTMLElement>(".st-empty")
    const detailTitle = find<HTMLElement>("[data-storage-detail-id]"), sector = find<HTMLElement>(".st-sector")
    const link = find<HTMLAnchorElement>(".st-contact")
    link.href = options.contactUrl
    const main = find<HTMLElement>(".st-main"), loading = find<HTMLElement>(".st-load"), retry = find<HTMLButtonElement>(".st-load button")
    const imageStatus = find<HTMLElement>(".st-img-status"), retryImage = find<HTMLButtonElement>(".st-img-status button")
    const geometryUrl = new URL(options.geometryUrl || "../../assets/storage/plan.json", options.inventoryUrl).href
    const units = new Map<string, Unit>(), shapes = new Map<string, Shape>(), plans = new Map<string, Plan>()
    const planButtons = new Map<string, HTMLButtonElement>(), zoneButtons = new Map<string, HTMLButtonElement>()
    const groups = new Map<string, SVGGElement>(), choices = new Map<string, HTMLOptionElement>()
    const placeholder = picker.options[0]
    let plan: Plan, zone = "", selected = "", preview = "", keyboard = ""
    let visible: string[] = [], box: Box, image: SVGImageElement, busy = false
    let sceneEvents: AbortController | null = null

    function detail() {
        const unit = units.get(preview || selected)
        const shape = unit && shapes.get(unit.id)
        const location = shape && plans.get(shape.plan)
        detailTitle.textContent = unit?.id || (visible.length ? "Válasszon tárolót" : "Nincs találat")
        empty.hidden = !!unit
        empty.textContent = visible.length ? "Válasszon tárolót az alaprajzon vagy a listából." : "Módosítsa a szűrőket, vagy válasszon másik alaprajzot."
        sector.hidden = !location
        if (location && shape) sector.textContent = shape.plan === "basement" ? location.label + " · " + shape.zone + " épületrész" : location.label
        find<HTMLElement>(".st-record").hidden = !unit
        if (unit) {
            find<HTMLElement>("[data-storage-area]").textContent = formatArea.format(unit.areaM2) + " m²"
            link.setAttribute("aria-label", "Érdeklődöm a tárolóról: " + unit.id)
        }
    }
    function point(id: string) {
        if (id && !visible.includes(id)) return
        groups.get(preview)?.removeAttribute("data-pointed")
        preview = id
        groups.get(id)?.setAttribute("data-pointed","")
        detail()
    }
    function tabStop(id: string) {
        groups.get(keyboard)?.setAttribute("tabindex","-1")
        keyboard = id
        groups.get(id)?.setAttribute("tabindex","0")
    }
    function refresh() {
        const lo = bound(minimum.value), hi = bound(maximum.value)
        const reversed = lo !== null && hi !== null && lo > hi
        const bad = Number.isNaN(lo) || Number.isNaN(hi) || reversed
        minimum.setAttribute("aria-invalid", String(Number.isNaN(lo) || reversed))
        maximum.setAttribute("aria-invalid", String(Number.isNaN(hi) || reversed))
        invalid.hidden = !bad
        invalid.textContent = reversed ? "A minimum nem lehet nagyobb a maximumnál." : "Adjon meg érvényes, nem negatív számot."
        reset.disabled = !minimum.value && !maximum.value
        const matches = [...units.values()].filter(unit => !bad && (lo === null || unit.areaM2 >= lo) && (hi === null || unit.areaM2 <= hi))
        const ids = new Set(matches.map(unit => unit.id))
        visible = []
        groups.forEach((g, id) => {
            const inZone = !zone || shapes.get(id)?.zone === zone
            g.style.display = inZone ? "" : "none"
            g.setAttribute("aria-hidden", String(!inZone))
            g.setAttribute("aria-disabled", String(!inZone || !ids.has(id)))
            if (inZone && ids.has(id)) visible.push(id)
        })
        if (selected && !visible.includes(selected)) {
            groups.get(selected)?.setAttribute("aria-pressed","false")
            selected = ""
        }
        if (preview && !visible.includes(preview)) point("")
        tabStop(visible.includes(keyboard) ? keyboard : selected || visible[0] || "")
        picker.replaceChildren(placeholder,...matches.map(unit => choices.get(unit.id)!))
        picker.value = selected
        picker.disabled = !ids.size
        count.dataset.count = String(visible.length)
        count.textContent = visible.length + " tároló"
        detail()
    }
    function center(id: string) {
        const g = groups.get(id)
        if (!g) return
        const r = g.getBoundingClientRect(), frame = scroll.getBoundingClientRect()
        scroll.scrollLeft += (r.left + r.right - frame.left - frame.right) / 2
        scroll.scrollTop += (r.top + r.bottom - frame.top - frame.bottom) / 2
    }
    function choose(id: string) {
        if (!visible.includes(id)) return
        groups.get(selected)?.setAttribute("aria-pressed", "false")
        selected = id
        groups.get(id)?.setAttribute("aria-pressed","true")
        tabStop(id)
        picker.value = id
        point("")
    }
    function layout() {
        if (!plan || !box || !scroll.clientWidth || !scroll.clientHeight) return
        const fit = Math.min(scroll.clientWidth / box[2], scroll.clientHeight / box[3])
        const local = plan.id !== "basement" || !!zone
        const widths = [...groups.keys()].map(id => shapes.get(id)!).filter(s => !zone || s.zone === zone).map(s => Math.min(...bounds(s.points).slice(2))).sort((a,b) => a-b)
        // Nearby storage doors can be very close. The building view keeps each unit legible while allowing the drawing to pan.
        const scale = local && widths.length ? Math.max(fit, 42 / widths[Math.floor(widths.length / 4)]) : fit
        map.style.width = Math.max(1,box[2] * scale) + "px"
        map.style.height = Math.max(1,box[3] * scale) + "px"
        find<HTMLElement>(".st-hint").hidden = box[2] * scale <= scroll.clientWidth + 1 && box[3] * scale <= scroll.clientHeight + 1
    }
    function navigate(event: KeyboardEvent, id: string) {
        if (!visible.includes(id)) return
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(id); return }
        if (!["Home","End","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)) return
        event.preventDefault()
        let next = id
        if (event.key === "Home" || event.key === "End") next = visible[event.key === "Home" ? 0 : visible.length - 1]
        else {
            const here = groups.get(id)!.getBoundingClientRect()
            const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight"
            const sign = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1
            let best = Infinity
            for (const candidate of visible) {
                const r = groups.get(candidate)!.getBoundingClientRect()
                const dx = (r.left+r.right-here.left-here.right)/2, dy = (r.top+r.bottom-here.top-here.bottom)/2
                const forward = sign*(horizontal ? dx : dy), across = Math.abs(horizontal ? dy : dx)
                const score = forward + 2.5 * across
                if (forward > 1 && score < best) { best = score; next = candidate }
            }
        }
        if (next !== id) { tabStop(next); groups.get(next)!.focus({preventScroll:true}); center(next) }
    }
    function button(container: Element, label: string, handler: () => void, lifetime = signal) {
        const b = doc.createElement("button")
        b.type = "button"; b.textContent = label
        b.addEventListener("click",handler,{signal:lifetime})
        container.append(b)
        return b
    }
    function showView(nextZone: string) {
        zone = nextZone
        box = plan.views?.[zone as Building] || plan.viewBox
        root.dataset.zone = zone || "overview"
        root.dataset.close = String(!!zone || plan.id !== "basement")
        map.setAttribute("viewBox",box.join(" "))
        for (const [key,b] of zoneButtons) b.setAttribute("aria-pressed",String(key === zone))
        point("")
        refresh()
        layout()
        scroll.scrollLeft = 0; scroll.scrollTop = 0
        if (selected || root.dataset.close === "true") center(selected || visible[0])
    }
    function showImage(reload = false) {
        const url = new URL(plan.imageUrl || options.backgroundUrl, geometryUrl)
        if (reload) url.searchParams.set("retry",String(Date.now()))
        imageStatus.hidden = false
        imageStatus.querySelector("span")!.textContent = "Alaprajz betöltése…"
        retryImage.hidden = true
        image.setAttribute("href",url.href)
    }
    function showPlan(next: Plan, nextZone = "") {
        sceneEvents?.abort()
        sceneEvents = new AbortController()
        const listen = {signal:sceneEvents.signal}
        plan = next
        root.dataset.plan = plan.id
        selected = preview = keyboard = ""
        for (const [key,b] of planButtons) b.setAttribute("aria-pressed",String(key === plan.id))
        const zones = find<HTMLElement>(".st-zones")
        zones.replaceChildren(); zoneButtons.clear()
        zones.hidden = !Object.keys(plan.views || {}).length
        if (!zones.hidden) for (const z of ["",...buildings.filter(z => plan.views?.[z])]) {
            const b = button(zones,z ? z+" épület" : "Áttekintés",() => showView(z),listen.signal)
            b.dataset.storageZone = z || "overview"
            zoneButtons.set(z,b)
        }
        groups.clear(); map.replaceChildren()
        image = svg("image")
        const [x,y,w,h] = plan.viewBox
        for (const [k,v] of Object.entries({x,y,width:w,height:h})) image.setAttribute(k,String(v))
        image.setAttribute("aria-hidden","true"); image.style.pointerEvents = "none"
        image.addEventListener("load",()=>{imageStatus.hidden = true},listen)
        image.addEventListener("error",()=>{imageStatus.querySelector("span")!.textContent = "Az alaprajz betöltése sikertelen."; retryImage.hidden = false},listen)
        map.append(image)
        for (const s of shapes.values()) {
            if (s.plan !== plan.id) continue
            const unit = units.get(s.id)!
            const g = svg("g"), poly = svg("polygon"), label = svg("text")
            g.setAttribute("class","st-unit"); g.dataset.storageUnit = s.id
            g.setAttribute("role","button"); g.setAttribute("tabindex","-1"); g.setAttribute("aria-pressed","false")
            g.setAttribute("aria-label",s.id + ", " + formatArea.format(unit.areaM2) + " m²")
            poly.setAttribute("points",s.points.map(pt => pt.join(",")).join(" "))
            const [bx,by,bw,bh] = bounds(s.points), [cx,cy] = s.label || [bx+bw/2, by+bh/2]
            label.setAttribute("x",String(cx)); label.setAttribute("y",String(cy))
            label.setAttribute("font-size",String(Math.min(bw*.47,bh*.66)))
            label.setAttribute("aria-hidden","true"); label.textContent = s.id.split(".").pop()!
            g.append(poly,label); map.append(g); groups.set(s.id,g)
            g.addEventListener("pointerenter",e=>{if(e.pointerType === "mouse") point(s.id)},listen)
            g.addEventListener("pointerleave",e=>{if(e.pointerType === "mouse" && preview === s.id) point("")},listen)
            g.addEventListener("focus",()=>{if(visible.includes(s.id)){tabStop(s.id);point(s.id)}},listen)
            g.addEventListener("blur",()=>{if(preview === s.id) point("")},listen)
            g.addEventListener("click",()=>choose(s.id),listen)
            g.addEventListener("keydown",e=>navigate(e,s.id),listen)
        }
        showView(nextZone)
        showImage()
    }
    function setInventory(rows: Unit[], geometry: {plans: Plan[]; units: Shape[]}) {
        const pointOK = (p:Point) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
        const boxOK = (b:Box) => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > 0 && b[3] > 0
        plans.clear(); units.clear(); shapes.clear(); choices.clear()
        for (const p of geometry.plans) {
            if (!p.id || !p.label || !boxOK(p.viewBox) || Object.values(p.views || {}).some(b => !boxOK(b)) || plans.has(p.id)) throw Error()
            plans.set(p.id,p)
        }
        for (const u of rows) {
            if (!u.id || !Number.isFinite(u.areaM2) || u.areaM2 <= 0 || units.has(u.id)) throw Error()
            units.set(u.id,u)
            const option = doc.createElement("option")
            option.value = u.id; option.textContent = u.id
            choices.set(u.id,option)
        }
        for (const s of geometry.units) {
            if (!units.has(s.id) || !plans.has(s.plan) || shapes.has(s.id) || !Array.isArray(s.points) || s.points.length < 3 || !s.points.every(pointOK) || (s.label && !pointOK(s.label)) || Math.min(...bounds(s.points).slice(2)) <= 0) throw Error()
            shapes.set(s.id,s)
        }
        if (!units.size || shapes.size !== units.size || !plans.has("basement")) throw Error()
    }
    async function load() {
        if (busy || signal.aborted) return
        busy = true; retry.hidden = true
        loading.querySelector("span")!.textContent = "Tárolók betöltése…"
        try {
            const [rows,geometry] = await Promise.all([options.inventoryUrl,geometryUrl].map(async url => {
                const response = await win.fetch(url,{signal,credentials:"omit",cache:"no-cache"})
                if (!response.ok) throw Error()
                return response.json()
            }))
            if (signal.aborted) return
            setInventory(rows,geometry)
            const levels = find(".st-levels")
            levels.replaceChildren(); planButtons.clear()
            for (const p of plans.values()) {
                const b = button(levels,p.label,()=>{if(plan.id !== p.id)showPlan(p)})
                if (p.id === "ground-A" || p.id === "ground-B") {
                    const full = doc.createElement("span"), short = doc.createElement("span")
                    full.className = "st-level-long"; full.textContent = p.label
                    short.className = "st-level-short"; short.textContent = p.id.slice(-1) + " · földszint"
                    b.setAttribute("aria-label",p.label)
                    b.replaceChildren(full,short)
                }
                b.dataset.storageFloor = p.id
                planButtons.set(p.id,b)
            }
            main.hidden = false; loading.hidden = true
            showPlan(plans.get("basement")!)
        } catch {
            if (!signal.aborted) {
                main.hidden = true; loading.hidden = false; retry.hidden = false
                loading.querySelector("span")!.textContent = "A tárolók betöltése sikertelen."
            }
        } finally { busy = false }
    }
    picker.addEventListener("change",()=>{
        const shape = shapes.get(picker.value)
        if (!shape) {
            groups.get(selected)?.setAttribute("aria-pressed","false")
            selected = ""; point(""); return
        }
        const next = plans.get(shape.plan)!
        const nextZone = next.views?.[shape.zone] ? shape.zone : ""
        if (next !== plan) showPlan(next,nextZone)
        else if (zone !== nextZone) showView(nextZone)
        choose(shape.id); center(shape.id)
    },{signal})
    minimum.addEventListener("input",refresh,{signal}); maximum.addEventListener("input",refresh,{signal})
    reset.addEventListener("click",()=>{minimum.value = maximum.value = "";refresh();minimum.focus({preventScroll:true})},{signal})
    retry.addEventListener("click",()=>void load(),{signal}); retryImage.addEventListener("click",()=>showImage(true),{signal})
    find("[data-storage-back]").addEventListener("click",options.onBack,{signal})
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(layout) : null
    observer?.observe(scroll)
    win.addEventListener("resize",layout,{signal})
    signal.addEventListener("abort",()=>{
        sceneEvents?.abort()
        observer?.disconnect()
        root.remove()
    },{once:true})
    void load()
}
