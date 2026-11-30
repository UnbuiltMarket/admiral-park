// Run with Playwright installed. HOMEPAGE_TEST_URL can point at a private Framer preview.
// For protected pages pass HOMEPAGE_GUEST_CODE through the environment or standard input.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { readFileSync } from "node:fs"

const require = createRequire(import.meta.url)
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright")
const engine = process.argv[2] || "chromium"
const browser = engine === "webkit" ? await webkit.launch() :
    await chromium.launch({channel: process.env.CHROME_CHANNEL || "chrome"})
const url = process.env.HOMEPAGE_TEST_URL || "https://admiralpark.hu/homepage-draft-3"
const page = await browser.newPage({viewport:{width:1280,height:730}})
const visibleRoot = "[data-admiral-homepage]:visible"
let releaseBootstrap

try {
    await page.goto(url, {waitUntil:"domcontentloaded"})
    const gate = page.locator("#admiral-guest-gate")
    if (await gate.isVisible()) {
        const code = process.env.HOMEPAGE_GUEST_CODE || (!process.stdin.isTTY && readFileSync(0, "utf8").trim())
        assert.ok(code, "Supply the guest code for this protected page")
        await gate.locator('input[type="password"]').fill(code)
        await gate.locator('[type="submit"]').click()
        await gate.waitFor({state:"detached"})
    }
    const mainScript = /\/script_main\.[^/?]+\.mjs(?:\?|$)/
    for (const scenario of ["buffered", "expired"]) {
        const hold = new Promise(resolve => { releaseBootstrap = resolve })
        let intercepted = false
        await page.route(mainScript, async route => {
            intercepted = true
            await hold
            await route.continue()
        })
        await page.reload({waitUntil:"commit"})
        await page.locator(visibleRoot).first().waitFor({state:"visible"})
        await page.waitForFunction(() => !!window.admiralTourStartup)
        await page.mouse.move(640,365)
        await page.mouse.wheel(0,scenario === "buffered" ? 900 : 600)
        // Mouse.wheel completes before the browser's asynchronous scroll and event dispatch.
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
        assert.equal(await page.evaluate(() => scrollY),0)
        if (scenario === "expired") {
            await page.waitForFunction(() => !window.admiralTourStartup)
            await page.mouse.wheel(0,600)
            await page.waitForFunction(() => scrollY >= 500)
        }
        assert.equal(intercepted,true,"The test must control Framer's bootstrap response")
        releaseBootstrap()
        if (scenario === "buffered") {
            await page.waitForFunction(() => [...document.querySelectorAll("[data-admiral-homepage]")].some(el =>
                el.getBoundingClientRect().width && ["approach","building"].includes(el.dataset.homepageStage)))
            assert.equal(await page.evaluate(() => scrollY),0)
        } else {
            await page.waitForFunction(() => !!document.querySelector('[data-journey-input-ready="true"]'))
            assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).position),"fixed")
            const y = await page.evaluate(() => scrollY)
            await page.mouse.wheel(0,180)
            await page.waitForFunction(previous => scrollY > previous, y)
        }
        console.log(engine, scenario, "passed")
        await page.unrouteAll({behavior:"wait"})
        await page.evaluate(() => scrollTo({top:0,behavior:"instant"}))
    }
} finally {
    releaseBootstrap?.()
    await page.unrouteAll({behavior:"wait"})
    await browser.close()
}
