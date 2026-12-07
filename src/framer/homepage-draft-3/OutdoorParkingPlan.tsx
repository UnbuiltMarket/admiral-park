type Point = [number, number]
type Space = { id: string; points: Point[]; label?: Point; planAreaM2?: number }
type Drawing = { viewBox: [number, number, number, number]; imageUrl: string; spaces: Space[] }
type Options = { inventoryUrl: string; contactUrl: string; signal: AbortSignal }

function readDrawing(rows: unknown, drawing: Drawing): Drawing {
    if (!Array.isArray(rows) || !rows.length || !drawing || !Array.isArray(drawing.spaces)
        || !Array.isArray(drawing.viewBox) || drawing.viewBox.length !== 4
        || !drawing.viewBox.every(Number.isFinite) || !(drawing.viewBox[2] > 0 && drawing.viewBox[3] > 0)
        || typeof drawing.imageUrl !== "string" || !drawing.imageUrl.trim()) throw Error("Invalid outdoor plan")
    const spaces = new Map<string, Space>()
    const isPoint = (p: Point) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
    for (const shape of drawing.spaces) {
        if (!shape?.id || spaces.has(shape.id) || !Array.isArray(shape.points) || shape.points.length < 3
            || !shape.points.every(isPoint) || (shape.label && !isPoint(shape.label))) throw Error("Invalid outdoor space")
        for (const axis of [0,1]) {
            const values = shape.points.map(p=>p[axis])
            if (Math.max(...values) <= Math.min(...values)) throw Error("Empty outdoor space")
        }
        spaces.set(shape.id, shape)
    }
    // Supply the picker in inventory order; every entry must join one shape in this plan.
    const ordered = rows.map(row => {
        const shape = spaces.get(row?.id)
        if (!shape) throw Error("Unmatched outdoor inventory")
        spaces.delete(row.id)
        return shape
    })
    if (spaces.size) throw Error("Unmatched outdoor geometry")
    return {...drawing, spaces: ordered}
}

export function mountOutdoorParking(panel: HTMLElement, options: Options) {
    const {signal} = options
    if (signal.aborted || panel.hasAttribute("data-outdoor-parking")) return
    panel.dataset.outdoorParking = ""
    const doc = panel.ownerDocument, win = doc.defaultView || window
    const garageUrl = new URL(options.inventoryUrl, doc.baseURI)
    const dataUrl = new URL("outdoor-parking-spaces.json", garageUrl)
    const planUrl = new URL("../../assets/outdoor-parking/plan.json", garageUrl)
    panel.innerHTML = `
      <div class="pp-event pp-load" role="status"><span>Parkolóhelyek betöltése…</span><button type="button" hidden>Újrapróbálás</button></div>
      <div class="pp-outdoor-main" hidden>
        <div class="pp-controls">
          <label class="pp-picker">Beállószám <select data-outdoor-picker><option value="">Válasszon…</option></select></label>
          <div class="pp-zoom" role="group" aria-label="Alaprajz nagyítása">
            <button type="button" data-outdoor-zoom="fit" aria-pressed="true">Áttekintés</button>
            <button type="button" data-outdoor-zoom="in" aria-pressed="false">Nagyítás</button>
          </div>
          <span class="pp-count" data-outdoor-count></span>
        </div>
        <div class="pp-body"><div style="min-width:0"><div class="pp-viewport">
          <div class="pp-event pp-img-event" role="status"><span>Alaprajz betöltése…</span><button type="button" hidden>Újrapróbálás</button></div>
          <div class="pp-scroller" data-outdoor-scroll><div class="pp-sheet"><svg class="pp-map" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Felszíni parkolóhelyek alaprajza"></svg></div></div>
        </div><p class="pp-pan" hidden>Az alaprajz görgetéssel mozgatható.</p></div>
        <aside class="pp-details" data-outdoor-details>
          <span class="pp-sector" hidden>Felszíni parkoló</span><h3 data-outdoor-detail-id>Válasszon beállót</h3>
          <p>Válasszon parkolóhelyet az alaprajzon vagy a számozott listában.</p>
          <dl class="pp-values" hidden><div><dt>Terület a tervrajz szerint</dt><dd data-outdoor-plan-area></dd></div></dl>
          <a class="pp-contact" hidden>Érdeklődöm</a>
        </aside></div>
      </div>`
    const find = <T extends Element,>(selector: string) => panel.querySelector<T>(selector)!
    const svg = <K extends keyof SVGElementTagNameMap,>(tag: K) => doc.createElementNS("http://www.w3.org/2000/svg",tag)
    const status = find<HTMLElement>(".pp-load"), main = find<HTMLElement>(".pp-outdoor-main")
    const message = find<HTMLElement>(".pp-load span"), retry = find<HTMLButtonElement>(".pp-load button")
    const imageStatus = find<HTMLElement>(".pp-img-event"), retryImage = find<HTMLButtonElement>(".pp-img-event button")
    const map = find<SVGSVGElement>(".pp-map"), scroll = find<HTMLElement>(".pp-scroller")
    const picker = find<HTMLSelectElement>("[data-outdoor-picker]"), contact = find<HTMLAnchorElement>(".pp-contact")
    contact.href = options.contactUrl
    const groups = new Map<string, SVGGElement>()
    const centers = new Map<string, Point>()
    const planAreas = new Map<string, string>()
    const formatArea = new Intl.NumberFormat("hu-HU", {minimumFractionDigits:2,maximumFractionDigits:2})
    const image = svg("image")
    image.style.pointerEvents = "none"; image.setAttribute("aria-hidden","true")
    let drawing: Drawing | null = null, minBay = Infinity
    let chosen = "", preview = "", keyboard = "", zoom = false, loading = false

    function detail() {
        const id = preview || chosen
        find<HTMLElement>("[data-outdoor-detail-id]").textContent = id || "Válasszon beállót"
        find<HTMLElement>(".pp-details p").hidden = !!id
        find<HTMLElement>(".pp-sector").hidden = !id
        const area = planAreas.get(id)
        find<HTMLElement>(".pp-values").hidden = !area
        find<HTMLElement>("[data-outdoor-plan-area]").textContent = area || ""
        contact.hidden = !id
        if (id) contact.setAttribute("aria-label", "Érdeklődöm erről a beállóról: " + id)
    }
    function point(id: string) {
        groups.get(preview)?.removeAttribute("data-pointed")
        preview = id
        if (id) groups.get(id)?.setAttribute("data-pointed","")
        detail()
    }
    function tabStop(id: string) {
        groups.get(keyboard)?.setAttribute("tabindex","-1")
        keyboard = id
        groups.get(id)?.setAttribute("tabindex","0")
    }
    function center(id: string) {
        if (!zoom) return
        const target = groups.get(id)?.getBoundingClientRect()
        if (!target) return
        const frame = scroll.getBoundingClientRect()
        scroll.scrollLeft += (target.left + target.right - frame.left - frame.right) / 2
        scroll.scrollTop += (target.top + target.bottom - frame.top - frame.bottom) / 2
    }
    function choose(id: string) {
        groups.get(chosen)?.setAttribute("aria-pressed","false")
        chosen = id
        picker.value = id
        if (id) { tabStop(id); groups.get(id)!.setAttribute("aria-pressed","true") }
        point("")
    }
    function layout() {
        if (!drawing || !scroll.clientWidth || !scroll.clientHeight) return
        const [, , w, h] = drawing.viewBox
        const fit = Math.min(scroll.clientWidth/w, scroll.clientHeight/h)
        const scale = zoom ? Math.max(fit*1.65,46/minBay) : fit
        map.style.width = w*scale + "px"
        map.style.height = h*scale + "px"
        find<HTMLElement>(".pp-pan").hidden = !zoom || (w*scale <= scroll.clientWidth+1 && h*scale <= scroll.clientHeight+1)
    }
    function setZoom(value: boolean) {
        zoom = value
        find("[data-outdoor-zoom=in]").setAttribute("aria-pressed",String(zoom))
        find("[data-outdoor-zoom=fit]").setAttribute("aria-pressed",String(!zoom))
        layout()
        if (zoom) center(chosen || keyboard)
        else { scroll.scrollTop = 0; scroll.scrollLeft = 0 }
    }
    function navigate(event: KeyboardEvent, id: string) {
        const key = event.key
        if (key === " " || key === "Enter") { event.preventDefault(); choose(id); return }
        if (!["Home","End","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(key)) return
        event.preventDefault()
        let next = id
        if (key === "Home" || key === "End") {
            const ids = [...groups.keys()]
            next = key === "Home" ? ids[0] : ids[ids.length-1]
        } else {
            const [x,y] = centers.get(id)!
            const horizontal = key === "ArrowLeft" || key === "ArrowRight"
            const sign = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1
            let best = Infinity
            for (const [other,[cx,cy]] of centers) {
                const along = sign * (horizontal ? cx-x : cy-y)
                const across = Math.abs(horizontal ? cy-y : cx-x)
                const score = along + 2.5 * across
                if (along > .001 && across <= along*1.6 && score < best) { best = score; next = other }
            }
        }
        tabStop(next); groups.get(next)!.focus({preventScroll:true}); center(next)
    }
    function showImage(reload = false) {
        if (!drawing) return
        const url = new URL(drawing.imageUrl, planUrl)
        if (reload) url.searchParams.set("retry",String(Date.now()))
        imageStatus.hidden = false
        find<HTMLElement>(".pp-img-event span").textContent = "Alaprajz betöltése…"
        retryImage.hidden = true
        image.setAttribute("href",url.href)
    }
    function install(plan: Drawing) {
        drawing = plan
        const [x,y,width,height] = plan.viewBox
        map.setAttribute("viewBox",plan.viewBox.join(" "))
        for (const [name,val] of Object.entries({x,y,width,height})) image.setAttribute(name,String(val))
        map.appendChild(image)
        for (const {id,points,label,planAreaM2} of plan.spaces) {
            const xs = points.map(p=>p[0]), ys = points.map(p=>p[1])
            const w = Math.max(...xs)-Math.min(...xs), h = Math.max(...ys)-Math.min(...ys)
            const [cx,cy] = label || [Math.min(...xs)+w/2,Math.min(...ys)+h/2]
            minBay = Math.min(minBay,w,h)
            centers.set(id,[cx,cy])
            const group = svg("g"), poly = svg("polygon"), num = svg("text")
            group.setAttribute("class","pp-bay pp-outdoor-space")
            group.dataset.outdoorSpace = id
            const area = typeof planAreaM2 === "number" && Number.isFinite(planAreaM2) && planAreaM2 > 0
                ? formatArea.format(planAreaM2) + " m²" : ""
            if (area) planAreas.set(id,area)
            group.setAttribute("role","button"); group.setAttribute("aria-label",area ? id + ", terület a tervrajz szerint: " + area : id)
            group.setAttribute("tabindex","-1"); group.setAttribute("aria-pressed","false")
            poly.setAttribute("points",points.map(p=>p.join(",")).join(" "))
            num.setAttribute("x",String(cx)); num.setAttribute("y",String(cy))
            num.style.fontSize = Math.min(w*.5,h*.48) + "px"
            num.setAttribute("aria-hidden","true"); num.textContent = id.split(".").pop()!
            group.append(poly,num); map.appendChild(group); groups.set(id,group)
            const opt = doc.createElement("option"); opt.value = id; opt.textContent = id; picker.appendChild(opt)
            group.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")point(id)},{signal})
            group.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse" && preview===id)point("")},{signal})
            group.addEventListener("focus",()=>{tabStop(id);point(id)},{signal})
            group.addEventListener("blur",()=>{if(preview===id)point("")},{signal})
            group.addEventListener("click",()=>choose(id),{signal})
            group.addEventListener("keydown",e=>navigate(e,id),{signal})
        }
        const count = find<HTMLElement>("[data-outdoor-count]")
        count.dataset.count = String(groups.size); count.textContent = groups.size + " beálló"
        tabStop(plan.spaces[0].id)
        status.hidden = true; main.hidden = false
        layout(); showImage()
    }
    async function load() {
        if (loading || signal.aborted) return
        loading = true; retry.hidden = true; message.textContent = "Parkolóhelyek betöltése…"
        try {
            const [rows,plan] = await Promise.all([dataUrl,planUrl].map(async url=>{
                const response = await win.fetch(url.href,{signal,credentials:"omit",cache:"no-cache"})
                if (!response.ok) throw Error("Outdoor parking unavailable")
                return response.json()
            }))
            if (!signal.aborted) install(readDrawing(rows,plan))
        } catch {
            if (!signal.aborted) {message.textContent="A felszíni parkolóhelyek betöltése sikertelen.";retry.hidden=false}
        } finally { loading = false }
    }
    picker.addEventListener("change",()=>{choose(picker.value);center(chosen)},{signal})
    for (const button of panel.querySelectorAll<HTMLButtonElement>("[data-outdoor-zoom]")) {
        button.addEventListener("click",()=>setZoom(button.dataset.outdoorZoom === "in"),{signal})
    }
    image.addEventListener("load",()=>{imageStatus.hidden=true},{signal})
    image.addEventListener("error",()=>{
        imageStatus.hidden=false;find<HTMLElement>(".pp-img-event span").textContent="Az alaprajz betöltése sikertelen.";retryImage.hidden=false
    },{signal})
    retryImage.addEventListener("click",()=>showImage(true),{signal})
    retry.addEventListener("click",()=>{void load()},{signal})
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(layout) : null
    observer?.observe(scroll)
    win.addEventListener("resize",layout,{signal})
    signal.addEventListener("abort",()=>observer?.disconnect(),{once:true})
    void load()
}
