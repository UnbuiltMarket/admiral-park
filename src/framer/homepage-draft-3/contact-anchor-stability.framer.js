// Keep the native contact fragment aligned while the mobile sections finish sizing.
const home = api.tree.get("HQgOOegzF")
if (home?.path !== "/") throw new Error("Expected the published tour homepage")
const name = "Admiral Park · Mobile contact anchor"
const code = `<script>
(() => {
    const key = Symbol.for("admiral-park:mobile-contact-anchor")
    window[key]?.abort()
    const lifetime = new AbortController()
    window[key] = lifetime
    const mobile = matchMedia("(max-width: 767px)")
    const fragment = "#kapcsolat"
    const lockAttribute = "data-admiral-guest-locked"
    const requested = () => location.pathname === "/" && location.hash === fragment && mobile.matches
    let stop = () => {}

    function settle() {
        stop()
        if (!requested()) return

        const controller = new AbortController()
        const { signal } = controller
        let frame = 0, deadline = 0
        const sizes = new ResizeObserver(schedule)
        const gate = new MutationObserver(schedule)
        const bodyStyle = new MutationObserver(schedule)

        stop = () => {
            controller.abort()
            sizes.disconnect()
            gate.disconnect()
            bodyStyle.disconnect()
            cancelAnimationFrame(frame)
            clearTimeout(deadline)
        }
        function schedule() {
            if (!frame && !signal.aborted) frame = requestAnimationFrame(adjust)
        }
        function adjust() {
            frame = 0
            if (!requested()) { stop(); return }
            if (document.documentElement.hasAttribute(lockAttribute) || !document.body ||
                getComputedStyle(document.body).position === "fixed") return

            const target = [...document.querySelectorAll('[id="kapcsolat"]')].find(element => {
                const box = element.getBoundingClientRect()
                return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility === "visible"
            })
            if (!target) return
            // Start the window only once the visitor has access and the target exists.
            if (!deadline) deadline = setTimeout(stop, 4000)
            const maxScroll = document.scrollingElement.scrollHeight - innerHeight
            const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
            const offset = target.getBoundingClientRect().top + scrollY - margin
            const desired = Math.max(0, Math.min(maxScroll, offset))
            if (Math.abs(desired - scrollY) > 2)
                window.scrollTo({ top: desired, behavior: "instant" })
        }
        function attachBody() {
            if (!document.body || signal.aborted) return
            sizes.observe(document.body)
            bodyStyle.observe(document.body, { attributes: true, attributeFilter: ["style"] })
            schedule()
        }
        function manualInput(event) {
            if (!event.isTrusted || event.target?.closest?.("#admiral-guest-gate")) return
            if (event.type !== "keydown" || ["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " ", "Tab"].includes(event.key)) stop()
        }

        sizes.observe(document.documentElement)
        gate.observe(document.documentElement, { attributes: true, attributeFilter: [lockAttribute] })
        if (document.body) attachBody()
        else document.addEventListener("DOMContentLoaded", attachBody, { once: true, signal })
        window.addEventListener("load", schedule, { once: true, signal })
        window.addEventListener("resize", schedule, { passive: true, signal })
        document.fonts?.ready.then(schedule)
        for (const event of ["pointerdown", "touchstart", "wheel", "keydown"])
            window.addEventListener(event, manualInput, { capture: true, passive: true, signal })
        lifetime.signal.addEventListener("abort", stop, { once: true, signal })
        schedule()
    }

    const options = { signal: lifetime.signal }
    window.addEventListener("pagehide", () => stop(), options)
    window.addEventListener("popstate", () => stop(), options)
    window.addEventListener("hashchange", () => { if (!requested()) stop() }, options)
    // Framer can update a same-page link through History without a hashchange event.
    window.addEventListener("click", event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const link = event.target?.closest?.("a[href]")
        if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return
        const url = new URL(link.href, location.href)
        if (url.origin === location.origin && url.pathname === "/" && url.hash === fragment)
            requestAnimationFrame(() => { if (!lifetime.signal.aborted) settle() })
    }, { ...options, capture: true, passive: true })

    if (performance.getEntriesByType("navigation")[0]?.type !== "back_forward") {
        // A script at the start of the head can run before the phone viewport is set.
        if (document.readyState === "loading")
            document.addEventListener("DOMContentLoaded", settle, { ...options, once: true })
        else settle()
    }
})()
</script>`
const existing = api.tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === name)
const fields = { name, code, pageIds: [home.id], placement: "headStart", loadMode: "always" }
if (existing) api.tree.patch(existing.id, fields)
else api.tree.insert("CustomCodeNode", "admiral-mobile-contact-anchor", { parent: api.tree.root.id, ...fields })
