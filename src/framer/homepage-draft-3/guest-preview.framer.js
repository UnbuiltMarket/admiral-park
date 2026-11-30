// Page-scoped Framer program for the informal customer review.
const reviewPageId = "HQgOOegzF"
const reviewPath = "/homepage-draft-3"
const review = api.tree.get(reviewPageId)
if (review?.path !== reviewPath || api.tree.get("Phxhru9uu")?.path !== "/homepage-draft" || api.tree.get("augiA20Il")?.path !== "/") {
    throw new Error("The customer review, working draft, and public homepage must be separate pages")
}

const guestPreview = `<style>
html[data-admiral-guest-locked],html[data-admiral-guest-locked] body { overflow: hidden !important; }
html[data-admiral-guest-locked] body > :not(#admiral-guest-gate) { visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }
#admiral-guest-gate {
    --review-photo: url("https://cdn.jsdelivr.net/gh/UnbuiltMarket/admiral-park@a3ff5a346f501a0d2af5b4466c2d2f95b30a3fb0/assets/orbit-compat-v06/stills/seq01-start.webp");
    position: fixed; inset: 0; z-index: 100000; isolation: isolate; box-sizing: border-box;
    margin: 0; width: 100%; height: 100%; height: 100dvh; max-width: none; max-height: none;
    overflow-x: hidden; overflow-y: auto; border: 0; clip-path: inset(0); color: #143451; background: #254962;
    padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
    font-family: system-ui, Arial, sans-serif;
}
#admiral-guest-gate[open] { display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; }
#admiral-guest-gate::backdrop { background: #254962; }
#admiral-guest-gate [data-guest-photo] {
    position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; contain: paint;
}
#admiral-guest-gate [data-guest-photo]::before {
    content: ""; position: absolute; inset: -4px;
    background: linear-gradient(160deg, rgb(8 33 54 / 6%), rgb(10 32 50 / 12%)), var(--review-photo) center / cover no-repeat;
    filter: blur(2px);
}
#admiral-guest-gate form {
    box-sizing: border-box; width: min(100%, 396px); min-width: 0; padding: clamp(18px, 5vw, 26px); margin: 0;
    display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; border: 1px solid rgb(255 255 255 / 82%); border-radius: 28px;
    background: linear-gradient(145deg, rgb(250 253 255 / 94%), rgb(223 237 248 / 89%));
    box-shadow: 0 12px 46px rgb(5 23 40 / 28%);
}
#admiral-guest-gate label { font-size: 17px; font-weight: 650; line-height: 1.35; }
#admiral-guest-gate label:focus { outline: none; }
#admiral-guest-gate [data-guest-fields] { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; min-width: 0; }
#admiral-guest-gate :is(input,button) {
    box-sizing: border-box; min-height: 48px; margin: 0; border-radius: 24px; font-family: inherit;
}
#admiral-guest-gate input {
    width: 100%; min-width: 0; border: 1px solid #7899b1; padding: 0 14px; outline-offset: 2px;
    background: rgb(255 255 255 / 95%); color: #143451; font-size: 16px;
}
#admiral-guest-gate button {
    border: 1px solid #184b77; padding: 0 16px; color: white;
    background: linear-gradient(145deg, #256ba0, #154876 67%, #123c61);
    font-size: 14px; font-weight: 650; cursor: pointer;
}
#admiral-guest-gate :is(input,button,a):focus-visible { outline: 2px solid #105889; outline-offset: 2px; }
#admiral-guest-gate [data-guest-error] { margin: 0; color: #9b252d; font-size: 13px; line-height: 1.4; }
#admiral-guest-gate [data-guest-error]:empty { display: none; }
#admiral-guest-gate [data-guest-contacts] { border-top: 1px solid #afc3d1; padding-top: 12px; font-size: 14px; line-height: 1.4; }
#admiral-guest-gate [data-guest-contacts] p { margin: 0 0 4px; font-weight: 600; }
#admiral-guest-gate [data-guest-contacts] a {
    display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 0 10px;
    min-height: 44px; color: #164e75; text-decoration: underline; text-underline-offset: 3px;
}
#admiral-guest-gate [data-guest-contacts] a[href^="tel:"] { text-decoration: none; }
#admiral-guest-gate [data-guest-contacts] a[href^="tel:"] span:last-child {
    white-space: nowrap; font-variant-numeric: tabular-nums; text-decoration: underline;
}
@media (max-width: 767px) and (orientation: portrait) {
    #admiral-guest-gate { --review-photo: url("https://raw.githubusercontent.com/UnbuiltMarket/admiral-park/aab029cbcc11fe6deb90ade8104db1a3f704d6e7/assets/videos/homepage/seq-01/portrait/lake-opening-still.webp"); }
    #admiral-guest-gate [data-guest-photo]::before { background-position: center bottom; }
}
</style>
<script>
(() => {
    const instance = Symbol.for("admiralpark:guest-preview");
    if (window[instance]) { window[instance](); return; }
    const route = "/homepage-draft-3";
    const digest = "f2a8e8b14fb34242e30c2bac0b4c75e196b2cec899738f59e8a27027c4e3f715";
    const key = "admiralpark:guest:" + digest.slice(0, 12);
    const root = document.documentElement;
    const locked = "data-admiral-guest-locked";
    const gateId = "admiral-guest-gate";
    let unlocked = false;
    let gate = null;

    function reviewRoute() { return location.pathname.replace(/[/]+$/, "") === route; }
    function rememberAccess() {
        try { localStorage.setItem(key, "1"); }
        catch {
            try { sessionStorage.setItem(key, "1"); } catch {}
        }
    }
    function hasAccess() {
        if (unlocked) return true;
        try { if (localStorage.getItem(key) === "1") return true; } catch {}
        try {
            if (sessionStorage.getItem(key) !== "1") return false;
            rememberAccess();
            return true;
        }
        catch { return false; }
    }
    function removeGate() {
        if (gate?.open && typeof gate.close === "function") gate.close();
        gate?.remove();
        gate = null;
        root.removeAttribute(locked);
    }
    function mount() {
        if (!reviewRoute() || hasAccess()) { removeGate(); return; }
        root.setAttribute(locked, "");
        if (gate || !document.body) return;

        gate = document.createElement("dialog");
        gate.id = gateId;
        gate.lang = "hu";
        gate.setAttribute("aria-labelledby", "admiral-guest-label");
        gate.innerHTML = [
            '<div data-guest-photo aria-hidden="true"></div>',
            '<form method="post">',
            '<label id="admiral-guest-label" for="admiral-guest-password" tabindex="-1" autofocus>Egyedi azonosító</label>',
            '<div data-guest-fields>',
            '<input id="admiral-guest-password" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="admiral-guest-error">',
            '<button type="submit">Belépés</button>',
            '</div>',
            '<p id="admiral-guest-error" data-guest-error role="alert"></p>',
            '<section data-guest-contacts aria-labelledby="admiral-guest-help">',
            '<p id="admiral-guest-help">Egyedi azonosítójáért keresse értékesítőinket.</p>',
            '<a href="tel:+36303757574"><span>Nagy Dominik</span><span>+36 30 375 7574</span></a>',
            '<a href="tel:+36303874677"><span>Nagy György</span><span>+36 30 387 4677</span></a>',
            '<a href="mailto:info@admiralpark.hu">info@admiralpark.hu</a>',
            '</section>',
            '</form>',
        ].join("");
        const form = gate.querySelector("form");
        const input = gate.querySelector("input");
        const button = gate.querySelector("button");
        const error = gate.querySelector("[data-guest-error]");
        gate.addEventListener("cancel", event => event.preventDefault());
        input.addEventListener("input", () => {
            error.textContent = "";
            input.removeAttribute("aria-invalid");
        });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (button.disabled) return;
            button.disabled = true;
            try {
                const candidate = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input.value.trim()));
                const result = Array.from(new Uint8Array(candidate), byte => byte.toString(16).padStart(2, "0")).join("");
                if (result !== digest) {
                    error.textContent = "A megadott azonosító nem megfelelő.";
                    input.setAttribute("aria-invalid", "true");
                    input.focus();
                    input.select();
                    return;
                }
                unlocked = true;
                rememberAccess();
                removeGate();
            } catch {
                error.textContent = "A belépés most nem sikerült. Kérjük, próbálja újra.";
            } finally {
                button.disabled = false;
            }
        });
        document.body.append(gate);
        if (typeof gate.showModal === "function") gate.showModal();
        else gate.setAttribute("open", "");
    }

    window[instance] = mount;
    mount();
    if (!document.body) document.addEventListener("DOMContentLoaded", mount, { once: true });
    window.addEventListener("pageshow", mount);
    window.addEventListener("popstate", mount);
    window.addEventListener("storage", event => { if (event.key === key) mount(); });
    window.navigation?.addEventListener("navigatesuccess", mount);
})();
</script>`

const snippetName = "Admiral Park · Draft 3 guest access"
const existing = api.tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === snippetName)
const attributes = { name: snippetName, code: guestPreview, placement: "headStart", loadMode: "always", pageIds: [reviewPageId] }
if (existing) api.tree.patch(existing.id, attributes)
else api.tree.insert("CustomCodeNode", "draft-3-guest-access", { parent: api.tree.root.id, ...attributes })

// Framer's page duplication does not carry over these page-scoped snippets.
for (const id of ["Z7F6cJOEG", "iVcQx74S8", "LKracXcsZ", "zTteZlswu"]) {
    const snippet = api.tree.get(id)
    if (snippet?.pageIds?.length && !snippet.pageIds.includes(reviewPageId)) {
        api.tree.patch(id, { pageIds: [...snippet.pageIds, reviewPageId] })
    }
}

// Keep the shared preview site's Home and 3D links on the customer copy.
for (const variant of ["RBw5RGsxX", "otenexeuQ", "x5whu27Ce"]) {
    api.tree.patch(variant + "e4LTwxaux", { "link.href": reviewPath })
    api.tree.patch(variant + "xTlmQkqh9", { "$control__h5DL13tDk": reviewPath })
    api.tree.patch(variant + "eBheKMp04", { "$control__h5DL13tDk": reviewPath + "#orbit" })
}
api.tree.patch(reviewPageId, { draft: false })
