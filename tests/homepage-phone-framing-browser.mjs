// Run after npm ci and installing Playwright. Pass chromium or webkit as the browser argument.
// HOMEPAGE_TEST_URL optionally checks a deployed preview through its normal guest form.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import vm from "node:vm"
import { requireDev, ts } from "../scripts/tooling.mjs"

const { chromium, webkit, devices } = requireDev(process.env.PLAYWRIGHT_MODULE_PATH || "playwright")
const engine = process.argv[2] || "chromium"
assert.ok(engine === "chromium" || engine === "webkit", "Choose chromium or webkit")
const liveUrl = process.env.HOMEPAGE_TEST_URL
const fixtureUrl = "http://homepage.test/homepage-draft-3"
const source = new URL("../src/framer/homepage-draft-3/", import.meta.url)
const viewport = { width: 390, height: 760 }
const hero = '[data-admiral-homepage][data-journey-input-ready="true"]:visible'
const cameraSelector = "[data-orbit-viewport]"
const openingPoster = "assets/videos/homepage/seq-01/portrait/lake-opening-still.webp"
const readSource = name => readFileSync(new URL(name, source), "utf8")
const packageScript = name => path.join(path.dirname(requireDev.resolve(`${name}/package.json`)), "umd", `${name}.production.min.js`)

async function mountFixture(page) {
    let startup
    vm.runInNewContext(readSource("tour-startup.framer.js"), { api: { tree: {
        root: { id: "fixture" }, get: () => ({ id: "fixture", path: "/homepage-draft-3" }),
        getNodesOfTypes: () => [], insert: (_type, _id, fields) => { startup = fields.code },
    } } })
    assert.ok(startup, "The managed startup script is installed in the fixture")

    // Use the authored style and script copied to the customer preview at release.
    const story = readSource("working-story-framing.framer.js").match(/const code = (`<style[\s\S]+?<\/script>`)/)?.[1]
    assert.ok(story, "The managed portrait story snippet is present")
    const framing = vm.runInNewContext(story, { workingPath: "/homepage-draft-3" })
    const markup = `<!doctype html><html lang="hu"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">${startup}${framing}
        <style>html,body { margin: 0 } #fixture-stage { height: 100dvh }
        #fixture-stage img[data-ssr-poster] { width: 100%; height: 100dvh; object-fit: cover }
        #fixture-nav { position: fixed; z-index: 100; top: 8px; inset-inline: 8px; height: 46px; background: #d4dee4 }
        #fixture-article { min-height: 230dvh; padding: 4rem 1rem; background: #eef4f5 }</style></head>
        <body><nav id="fixture-nav" aria-label="Admiral Park"></nav>
        <main><div><section id="fixture-stage" data-framer-name="Hero Orbit Stage">
        <div data-admiral-homepage data-homepage-stage="opening"><img data-ssr-poster src="/${openingPoster}" alt="Admiral Park"></div>
        </section></div><article id="fixture-article" data-framer-name="helyszin"><h1>A környék fejlesztése</h1></article></main></body></html>`
    await page.route(fixtureUrl, route => route.fulfill({ contentType: "text/html", body: markup }))
    const assets = /https?:\/\/(?:homepage\.test|raw\.githubusercontent\.com|cdn\.jsdelivr\.net)\/.*(?:assets|data)\//
    await page.route(assets, route => {
        const requestPath = decodeURIComponent(new URL(route.request().url()).pathname)
        const relative = requestPath.match(/\/((?:assets|data)\/[^?]+)$/)?.[1]
        if (!relative || relative.split("/").includes("..")) return route.abort()
        const contentType = { ".avif": "image/avif", ".webp": "image/webp", ".png": "image/png",
            ".json": "application/json", ".bin": "application/octet-stream", ".mp4": "video/mp4" }[path.extname(relative)]
        try {
            const body = readFileSync(new URL(`../${relative}`, import.meta.url))
            return route.fulfill({ contentType, body, headers: { "Access-Control-Allow-Origin": "*" } })
        } catch (error) {
            if (error.code !== "ENOENT") throw error
            return route.fulfill({ status: 404 })
        }
    })
    // The reduced-motion portrait path uses the actual checked-in stills without a CDN dependency.
    await page.route(/^https:\/\/framerusercontent\.com\//, route => route.abort())
    await page.goto(fixtureUrl)
    await page.waitForFunction(() => document.querySelector("[data-ssr-poster]")?.naturalWidth > 0)
    for (const name of ["react", "react-dom"]) await page.addScriptTag({path:packageScript(name)})

    const fileNames = ["AdmiralPalette.tsx", "AdmiralScrollCue.tsx", "AdmiralApartmentDetailCard.tsx", "HERO_video_no_fullscreen.tsx"]
    const compilerOptions = {target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.React}
    const modules = fileNames.map(fileName => [fileName, ts.transpileModule(readSource(fileName), {fileName, compilerOptions}).outputText])
    await page.evaluate(modules => {
        scrollTo({ top: 220, behavior: "instant" })
        const registry = { react: React, framer: {
            useIsStaticRenderer: () => false, addPropertyControls() {}, ControlType: new Proxy({}, {get: (_, key) => key}),
        } }
        for (const [name, code] of modules) {
            const entry = { exports: {} }
            new Function("module", "exports", "require", code)(entry, entry.exports, id => registry[id])
            registry[`./${name}`] = entry.exports
        }
        const props = {
            orbitStartFrame: 0, orbitStories: false, showControls: false, apartmentLighting: false,
            portraitStoryOverlays: true, portraitApproachVideo: "/assets/videos/homepage/seq-03/portrait/seq3-v2.mp4",
            pageBackdrop: true, orbitBackground: "#ccd7de", style: { width: "100%", height: "100%" },
        }
        const Component = registry["./HERO_video_no_fullscreen.tsx"].default
        ReactDOM.createRoot(document.querySelector("#fixture-stage")).render(React.createElement(Component, props))
    }, modules)
}

async function openPreview(page) {
    await page.goto(liveUrl, { waitUntil: "domcontentloaded" })
    const gate = page.locator("#admiral-guest-gate")
    await page.locator("#admiral-guest-gate[open], [data-journey-input-ready=true]:visible").first().waitFor()
    if (await gate.isVisible()) {
        const code = process.env.HOMEPAGE_GUEST_CODE || (!process.stdin.isTTY && readFileSync(0, "utf8").trim())
        assert.ok(code, "Supply the review code for this protected preview")
        await gate.locator('input[type="password"]').fill(code)
        await gate.locator('[type="submit"]').tap()
        await gate.waitFor({ state: "detached" })
    }
    const bootstrap = /\/script_main\.[^/?]+\.mjs(?:\?|$)/
    const intercepted = Promise.withResolvers()
    const blocked = Promise.withResolvers()
    await page.route(bootstrap, async route => {
        intercepted.resolve()
        await blocked.promise
        await route.continue()
    })
    try {
        await page.reload({ waitUntil: "commit" })
        const deadline = new Promise((_, reject) => {
            AbortSignal.timeout(10_000).addEventListener("abort", () => reject(new Error("Framer bootstrap was not intercepted")), { once: true })
        })
        await Promise.race([intercepted.promise, deadline])
        await page.locator("[data-admiral-homepage]:visible").first().waitFor()
        assert.equal(await page.locator(hero).count(), 0, "Hold Framer before the tour is interactive")
        assert.ok(await page.evaluate(() => {
            scrollTo({ top: 220, behavior: "instant" })
            return scrollY > 100
        }), "Set a partial document scroll before releasing the preview bootstrap")
    } finally {
        blocked.resolve()
        await page.unrouteAll({ behavior: "wait" })
    }
}

async function state(page) {
    return page.locator(hero).first().evaluate(root => {
        const rect = element => element?.getBoundingClientRect()
        const visibleRect = selector => {
            for (const element of document.querySelectorAll(selector)) {
                const box = rect(element)
                if (box.width && box.height && getComputedStyle(element).visibility === "visible") return box
            }
        }
        const nav = visibleRect('#fixture-nav,[data-framer-name="Header || Appear"] [data-framer-name="Navbar"]')
        const article = visibleRect('#fixture-article,[data-framer-name="Helyszín, kert és műszaki adatok"]')
        const card = rect(root.querySelector(".orbit-studio-mobile-panel"))
        return { scroll: scrollY, height: innerHeight, body: getComputedStyle(document.body).position,
            top: rect(root)?.top, bottom: rect(root)?.bottom, camera: rect(root.querySelector("[data-orbit-viewport]"))?.top,
            garden: rect(root.querySelector('[data-phone-sequence-story="garden"] h2'))?.top, navEnd: nav?.bottom,
            article: article?.top, cardBottom: card?.bottom, frame: root.dataset.orbitFrame }
    })
}

async function tapCue(page, phase) {
    const cue = page.locator(hero).first().locator(`[data-phone-journey-cue="${phase}"]`)
    await cue.waitFor()
    const { x, y, width, height } = await cue.boundingBox()
    assert.ok(y + height / 2 >= 0 && y + height / 2 < viewport.height, `${phase} cue fits in the current viewport`)
    // Tap the on-screen position directly so Playwright cannot scroll the target into view first.
    await page.touchscreen.tap(x + width / 2, y + height / 2)
}

async function swipe(page, { dx, dy }) {
    const { x, y, width, height } = await page.locator(hero).first().locator(cameraSelector).boundingBox()
    const start = { x: Math.round(x + width * .59), y: Math.round(y + height * .46) }
    const end = { x: start.x + dx, y: start.y + dy }
    if (engine === "chromium") {
        const cdp = await page.context().newCDPSession(page)
        try {
            await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] })
            for (const fraction of [.2, .4, .6, .8, 1]) {
                await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
                    { x: start.x + dx * fraction, y: start.y + dy * fraction },
                ] })
            }
            await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
        } finally { await cdp.detach() }
        return
    }
    // WebKit exposes real taps. Dispatch the same event shape for the swipe listener.
    const prevented = await page.evaluate(({start, end}) => {
        const target = document.elementFromPoint(start.x, start.y)
        const dispatch = (type, point) => {
            const touch = { identifier: 1, target, clientX: point.x, clientY: point.y }
            const event = new Event(type, { bubbles: true, cancelable: true })
            Object.defineProperties(event, {
                touches: { value: type === "touchend" ? [] : [touch] }, changedTouches: { value: [touch] },
            })
            return !target.dispatchEvent(event)
        }
        dispatch("touchstart", start)
        const moved = dispatch("touchmove", end)
        dispatch("touchend", end)
        return moved
    }, {start, end})
    assert.equal(prevented, true, "The touch handler consumes the camera gesture before native scrolling")
}

async function checkFailedOrbitEntry(page) {
    await mountFixture(page)
    const entryImages = /\/(?:movement(?:-phone)?|checkpoints)\/0000\.(?:avif|webp)(?:\?|$)/
    await page.route(entryImages, route => route.fulfill({ status: 404, headers: { "Access-Control-Allow-Origin": "*" } }))
    await page.locator(hero).first().waitFor()
    await page.evaluate(() => { scrollTo({ top: 0, behavior: "instant" }); location.hash = "orbit" })
    const escape = page.locator("[data-orbit-continue-to-page]:visible")
    await escape.waitFor()
    await escape.tap()
    const article = page.locator("#fixture-article")
    assert.ok(await article.evaluate(el => Math.abs(el.getBoundingClientRect().top) <= 2 &&
        document.activeElement === el && getComputedStyle(document.body).position !== "fixed"),
        "Continue releases the tour and moves focus and the viewport to the article")
    await page.evaluate(() => window.scrollBy({ top: 250, behavior: "instant" }))
    assert.ok(await article.evaluate(el => el.getBoundingClientRect().top < -200), "The article can scroll past the failed entrance")
    await page.unroute(entryImages)
    // A native return can pause with the hero's bottom exactly at the viewport top.
    // Let observers deliver that zero-area edge before scrolling into the camera.
    await article.evaluate(async el => {
        el.scrollIntoView({ block: "start", behavior: "instant" })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
    await page.locator("[data-orbit-recovery]:visible").getByRole("button", { name: /újrapróbálása/i }).tap()
    await page.locator(`${hero}[data-homepage-stage="orbit"][data-orbit-state="checkpoint"]`).first().waitFor()
    assert.equal(await escape.count(), 0, "A successful retry dismisses the entrance recovery controls")
}

const browser = engine === "webkit" ? await webkit.launch() :
    await chromium.launch(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})
try {
    const context = await browser.newContext({ ...devices["iPhone 13"], viewport, reducedMotion: "reduce", serviceWorkers: "block" })
    const page = await context.newPage()
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    if (liveUrl) await openPreview(page)
    else await mountFixture(page)
    await page.locator(hero).first().waitFor()
    const partial = await state(page)
    assert.ok(partial.scroll > 100 && partial.top < -100 && partial.body !== "fixed", "Deferred mounting leaves ordinary article scroll available")
    await tapCue(page, "opening")
    await page.locator(hero).first().locator('[data-phone-journey-cue="neighborhood"]').waitFor()
    const aligned = await state(page)
    assert.ok(Math.abs(aligned.top) <= 2 && aligned.body === "fixed", "Explicit phone cue aligns and pins the entire stage")
    await tapCue(page, "neighborhood")
    await page.locator(hero).first().locator('[data-phone-journey-cue="garden"]').waitFor()
    const garden = await state(page)
    assert.ok(garden.navEnd > 0 && garden.garden >= garden.navEnd, "The Garden heading clears the fixed navigation")
    assert.ok(garden.bottom >= garden.height - 2 && garden.article >= garden.height - 2,
        "The following article stays below the framed Garden stage")
    await tapCue(page, "garden")
    const checkpoint = page.locator(`${hero}[data-homepage-stage="orbit"][data-orbit-state="checkpoint"]`).first()
    await checkpoint.waitFor()
    const entered = await state(page)
    assert.ok(entered.camera >= entered.navEnd && Math.abs(entered.top) <= 2, "The full Orbit camera clears the fixed header on arrival")

    await swipe(page, { dx: -90, dy: 0 })
    await page.waitForFunction(frame => [...document.querySelectorAll('[data-homepage-stage="orbit"][data-orbit-state="checkpoint"]')]
        .some(root => root.getBoundingClientRect().width > 0 && root.dataset.orbitFrame !== frame), entered.frame)
    const turned = await state(page)
    assert.equal(turned.scroll, entered.scroll, "A sideways turn rotates Orbit without scrolling the article")
    const movementPaths = await page.evaluate(() => performance.getEntriesByType("resource")
        .map(entry => new URL(entry.name).pathname)
        .filter(path => /\/orbit-(?:compat-)?v06\/movement(?:-phone)?\/\d{4}\.(?:webp|avif)$/.test(path)))
    assert.ok(movementPaths.length && movementPaths.every(path => path.includes("/movement-phone/")),
        "Portrait phones request the small movement assets throughout the turn")

    await swipe(page, { dx: 0, dy: -28 })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const short = await state(page)
    assert.ok(Math.abs(short.top) <= 2 && short.camera >= short.navEnd && short.scroll === turned.scroll,
        "A small upward camera gesture keeps the full Orbit and controls in view")
    await swipe(page, { dx: 0, dy: -99 })
    await page.waitForFunction(() => [...document.querySelectorAll('[data-homepage-stage="orbit"]')]
        .some(root => root.getBoundingClientRect().width > 0 && Math.abs(root.getBoundingClientRect().bottom) <= 2))
    const exited = await state(page)
    assert.equal(exited.frame, turned.frame, "A deliberate upward swipe opens the next section without turning the camera")
    assert.ok(Math.abs(exited.article) <= 2, "The following article aligns to the viewport")
    // Safari changes the visual viewport as its chrome collapses and reappears.
    // The absolute position of the article and the card above it must stay put.
    const articleY = exited.scroll + exited.article
    const cardY = exited.scroll + exited.cardBottom
    for (const height of [844, 678]) {
        await page.setViewportSize({ width: viewport.width, height })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const reading = await state(page)
        assert.ok(Math.abs(reading.scroll + reading.article - articleY) <= 1, "The infographic stays at its document position")
        assert.ok(Math.abs(reading.scroll + reading.cardBottom - cardY) <= 1, "The Orbit card stays at its document position")
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
    await page.waitForFunction(() => {
        const root = [...document.querySelectorAll("[data-phone-tour-layout]")].find(e => e.getBoundingClientRect().width)
        return root && Math.abs(root.getBoundingClientRect().bottom - (visualViewport?.height || innerHeight)) <= 2
    })
    const returned = await state(page)
    assert.ok(returned.cardBottom <= returned.bottom && returned.bottom - returned.cardBottom < 40,
        "The card fits above the safe-area inset when Orbit becomes active again")
    if (!liveUrl) {
        const failed = await context.newPage()
        try { await checkFailedOrbitEntry(failed) } finally { await failed.close() }
    }
    assert.deepEqual(errors, [])
    console.log(`${engine} ${browser.version()} passed phone framing, movement assets, Orbit turn and article exit.`)
} finally { await browser.close() }
