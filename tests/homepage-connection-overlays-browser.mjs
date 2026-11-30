// Run against a released Framer homepage or an integrated preview. Optional guest code on stdin.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"

const require = createRequire(import.meta.url)
const {webkit, devices} = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright")
const target = process.env.HOMEPAGE_TEST_URL || "https://admiralpark.hu/"
const code = process.env.HOMEPAGE_GUEST_CODE || (!process.stdin.isTTY && readFileSync(0, "utf8").trim())
const rootSelector = "[data-admiral-homepage]:visible"
const browser = await webkit.launch()

async function check(phone) {
    const page = await browser.newPage(phone
        ? {...devices["iPhone 13"], viewport: {width: 390, height: 740}}
        : {viewport: {width: 1366, height: 768}})
    try {
        await page.goto(target, {waitUntil: "domcontentloaded"})
        const gate = page.locator("#admiral-guest-gate")
        await page.locator("#admiral-guest-gate[open], [data-journey-input-ready=true]:visible").first().waitFor()
        if (await gate.isVisible()) {
            assert.ok(code, "Provide the access code for this preview")
            await gate.locator("input[type=password]").fill(code)
            await gate.locator("[type=submit]").click()
            await gate.waitFor({state:"detached"})
        }
        const hero = page.locator(rootSelector).first()
        const cue = name => hero.locator('[data-phone-journey-cue="' + name + '"]:visible')
        async function advance(phase) {
            if (phone) return cue(phase).tap()
            await page.mouse.move(450,360)
            await page.mouse.wheel(0,325)
        }
        await page.locator("[data-journey-input-ready=true]:visible").first().waitFor()
        await advance("opening")
        await page.locator('[data-admiral-homepage][data-homepage-stage="building"]:visible').first().waitFor()
        await page.waitForTimeout(300) // Separate the two wheel gestures.
        await hero.evaluate(root => {
            const video = root.querySelector("[data-admiral-connection-video]")
            const logo = document.querySelector('[data-hero-overlay="opening"][data-framer-name^="SEQ01 logo"]')
            if (!video || !logo) throw Error("Missing the Sequence 2 video or the live Framer logo override")
            const result = window.admiralConnectionAudit = {samples:0, writes:0}
            const middle = () => root.dataset.homepageStage === "connection" && !video.paused &&
                !video.seeking && video.readyState >= 3 &&
                video.currentTime > .25 * video.duration && video.currentTime < .75 * video.duration
            const monitor = new MutationObserver(records => {
                if (middle()) result.writes += records.length
            })
            monitor.observe(logo,{attributes:true,attributeFilter:["aria-hidden"]})
            function sample() {
                if (middle()) result.samples++
                if (root.dataset.homepageStage === "connection" && video.ended) monitor.disconnect()
                else requestAnimationFrame(sample)
            }
            sample()
        })
        await advance("neighborhood")
        const garden = phone ? cue("garden") : hero.locator('[data-seq3-garden-cue][data-visible="true"] button')
        await garden.waitFor({state:"visible",timeout:35000})
        assert.ok(await garden.isEnabled(), "The forward cue is usable at the garden")
        const result = await page.evaluate(() => window.admiralConnectionAudit)
        console.log(phone ? "Phone" : "Desktop", result)
        assert.ok(result.samples >= 3, "Observed multiple display frames in the middle of the film")
        // A layout refresh can legitimately notify an override. The ongoing film clock cannot.
        assert.ok(result.writes <= 2, "A hidden opening overlay must stay idle during stable SEQ02 playback")
    } finally { await page.close() }
}

try {
    await check(true)
    await check(false)
} finally { await browser.close() }
