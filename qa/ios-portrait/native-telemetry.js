// Diagnostic inputs here are scripted. The companion XCUITest records OS touch gestures.
if (location.search.includes('nativeTelemetry=1')) {
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
    const root = () => document.querySelector('#tour [data-admiral-homepage]')
    const cue = phase => root()?.querySelector(`[data-phone-journey-cue="${phase}"]`)
    function bounds(element) {
        const rect = element?.getBoundingClientRect()
        return rect ? { top:rect.top, bottom:rect.bottom, width:rect.width, height:rect.height } : null
    }
    const exposed = []
    for (const name of ['resize', 'scroll']) visualViewport.addEventListener(name, () => {
        exposed.push({ name, scrollY, height:visualViewport.height, offsetTop:visualViewport.offsetTop })
    })
    async function capture(name, extra = {}) {
        const hero = root()
        const rootBox = bounds(hero)
        const article = bounds(document.getElementById('article'))
        const low = visualViewport.offsetTop
        const high = low + visualViewport.height
        const canvas = hero?.querySelector('[data-orbit-render-canvas]')
        const state = {
            name, scripted:true, userAgent:navigator.userAgent, time:performance.now(),
            width:innerWidth, height:innerHeight, scrollY, root:rootBox, article,
            viewport:{ height:visualViewport.height, width:visualViewport.width, offsetTop:low, pageTop:visualViewport.pageTop, scale:visualViewport.scale },
            topCrop:rootBox ? Math.max(0, low-rootBox.top) : null,
            articleVisible:article ? Math.max(0, high-Math.max(low, article.top)) : null,
            stage:hero?.dataset.homepageStage, sequence:hero?.dataset.activeSequence,
            orbit:hero?.dataset.orbitState, frame:hero?.dataset.orbitFrame,
            garden:bounds(hero?.querySelector('[data-phone-sequence-story="garden"] h2')),
            camera:bounds(canvas), painted:canvas?.hasAttribute('data-orbit-painted'),
            videos:[...(hero?.querySelectorAll('video') || [])].map(video => ({
                t:video.currentTime, duration:video.duration, ready:video.readyState, error:video.error?.code
            })),
            viewportEvents:exposed.slice(-20),
            ...extra,
        }
        await fetch('/qa-telemetry',{ method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(state) })
    }
    async function waitFor(name, predicate, remaining = 15000) {
        const deadline = performance.now() + remaining
        while (performance.now() < deadline) {
            if (predicate()) {
                await capture(name)
                return true
            }
            await delay(100)
        }
        await capture(name + '-timeout')
        return false
    }
    async function syntheticCameraSwipe(distance) {
        const camera = root()?.querySelector('[data-orbit-render-canvas]')
        const view = camera?.getBoundingClientRect()
        if (!(view?.width && view?.height)) return
        const x = view.left + view.width / 2
        const y = view.top + view.height * .65
        const target = document.elementFromPoint(x,y) || camera
        function move(name, point, active = true) {
            const contact = { identifier:1, target, clientX:x, clientY:point }
            const event = new Event(name, { bubbles:true, cancelable:true })
            Object.defineProperties(event, {
                changedTouches:{value:[contact]},
                touches:{value:active ? [contact] : []},
                targetTouches:{value:active ? [contact] : []},
            })
            target.dispatchEvent(event)
        }
        move('touchstart',y)
        for (let i = 1; i <= 10; i++) {
            move('touchmove',y-distance*i/10)
            await delay(20)
        }
        move('touchend',y-distance,false)
    }
    void (async () => {
        const direct = new URLSearchParams(location.search).has('direct')
        let openingDirectOrbit = false
        function continueWithDirectOrbit() {
            openingDirectOrbit = true
            location.replace(location.pathname + '?nativeTelemetry=1&direct=1#orbit')
        }
        try {
            if (!direct) {
                if (!await waitFor('opening', () => cue('opening') && root()?.dataset.journeyInputReady === 'true')) {
                    continueWithDirectOrbit()
                    return
                }
                await delay(1800)
                cue('opening')?.click()
                if (!await waitFor('building', () => Boolean(cue('neighborhood')))) {
                    continueWithDirectOrbit()
                    return
                }
                cue('neighborhood')?.click()
                if (!await waitFor('garden', () => Boolean(cue('garden')))) {
                    continueWithDirectOrbit()
                    return
                }
                await delay(1500)
                await capture('garden-delayed')
                window.scrollBy({ top:86, behavior:'instant' })
                await delay(150)
                await capture('garden-before-tap')
                cue('garden')?.click()
                await waitFor('seq03', () => root()?.dataset.homepageStage === 'orbitApproach', 6000)
            }
            if (!await waitFor(direct ? 'orbit-direct' : 'orbit', () => root()?.dataset.homepageStage === 'orbit' &&
                root()?.dataset.orbitState === 'checkpoint')) return
            await syntheticCameraSwipe(40)
            await delay(550)
            await capture('orbit-short-up')
            await syntheticCameraSwipe(105)
            await delay(1000)
            await capture('orbit-long-up')
        } catch (error) {
            await capture('telemetry-error', { error:String(error) })
        } finally {
            if (!openingDirectOrbit) await capture('done')
        }
    })()
}
