// Capture the first forward gesture while the visible opening waits for Framer hydration.
const review = api.tree.get("HQgOOegzF")
if (!["/homepage-draft-3", "/"].includes(review?.path)) throw new Error("Expected the customer homepage route")
const name = "Admiral Park · Tour startup input"
const code = `<script>
(() => {
    window.admiralTourStartup?.take();
    const path = location.pathname;
    if ((path.replace(/[/]+$/, "") || "/") !== ${JSON.stringify(review.path)} || location.hash ||
        performance.getEntriesByType("navigation")[0]?.type === "back_forward") return;
    const controller = new AbortController();
    const options = {capture: true, passive: false, signal: controller.signal};
    let distance = 0, timer = 0, lastWheel = -Infinity, finger = null;
    function take() {
        controller.abort();
        clearTimeout(timer);
        delete window.admiralTourStartup;
        return distance;
    }
    function eligible(event, x, y) {
        if (location.pathname !== path || location.hash || document.hidden || Math.abs(scrollY) > 2) {
            take();
            return false;
        }
        if (event.defaultPrevented || document.documentElement.hasAttribute("data-admiral-guest-locked") ||
            event.target?.closest?.("dialog,nav,header,a,button,input,textarea,select,[contenteditable],[role=button],[role=link],[data-orbit-ignore]")) return false;
        for (const root of document.querySelectorAll("[data-admiral-homepage]")) {
            const box = root.getBoundingClientRect();
            if (!box.width || !box.height || Math.abs(box.top) > 2 || x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
            if (root.dataset.journeyInputReady === "true" || root.dataset.homepageStage !== "opening") {
                take();
                return false;
            }
            return true;
        }
        return false;
    }
    function hold(event, amount) {
        if (!event.cancelable) return;
        event.preventDefault();
        distance = amount;
        // Fail open even when Framer never hydrates. No body lock is held by this script.
        if (!timer) timer = setTimeout(take, 2500);
    }
    window.admiralTourStartup = {take};
    window.addEventListener("wheel", event => {
        if (event.ctrlKey || event.metaKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (event.deltaY <= 0) { distance = 0; return; }
        if (!eligible(event, event.clientX, event.clientY)) return;
        const now = performance.now();
        if (now - lastWheel > 160) distance = 0;
        lastWheel = now;
        hold(event, distance + event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1));
    }, options);
    window.addEventListener("touchstart", event => {
        const t = event.touches[0];
        finger = event.touches.length === 1 && eligible(event, t.clientX, t.clientY) ? t : null;
    }, {capture:true, passive:true, signal:controller.signal});
    window.addEventListener("touchmove", event => {
        if (!finger || event.touches.length !== 1) { finger = null; return; }
        const t = event.touches[0], dy = finger.clientY - t.clientY;
        if (dy > 0 && dy > Math.abs(t.clientX - finger.clientX) && eligible(event, finger.clientX, finger.clientY)) hold(event, dy);
    }, options);
    window.addEventListener("keydown", event => {
        if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
            ["ArrowDown","PageDown"," "].includes(event.key) && eligible(event, innerWidth/2, innerHeight/2)) hold(event, Infinity);
    }, options);
    window.addEventListener("pagehide", take, {once:true, signal:controller.signal});
    window.addEventListener("popstate", take, {once:true, signal:controller.signal});
    window.addEventListener("hashchange", take, {once:true, signal:controller.signal});
})();
</script>`
const existing = api.tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === name)
const fields = {name, code, pageIds: [review.id], placement: "headStart", loadMode: "always"}
if (existing) api.tree.patch(existing.id, fields)
else api.tree.insert("CustomCodeNode", "admiral-tour-startup", {parent: api.tree.root.id, ...fields})
