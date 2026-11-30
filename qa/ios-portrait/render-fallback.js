// Runs exclusively in the runner-local MobileSafari fixture during a driver outage.
(async () => {
    if (location.origin !== "http://127.0.0.1:8766") return
    const sleep = ms => new Promise(r => setTimeout(r, ms))
    const send = (event, name, state) => fetch("/qa-telemetry", {
        method: "POST", body: JSON.stringify({event, name, state})
    })
    const visible = e => e?.getBoundingClientRect().width && getComputedStyle(e).visibility !== "hidden"
    const first = selector => [...document.querySelectorAll(selector)].find(visible)
    const touches = () => window.iosLayoutAudit?.events?.filter(e => e[1] && e[0] === "touchend").at(-1)?.[2]
    let nativeAvailable = typeof tryNativeDrag !== "undefined" && tryNativeDrag
    const inputs = []
    const drag = async (name, direction) => {
        if (!nativeAvailable) return false
        const before = touches(), y = scrollY
        await send("native-drag",direction,{})
        for (let n=0;n<28 && touches()===before;n++) await sleep(100)
        await sleep(500)
        const delivered = touches() !== before
        inputs.push({name,kind:"Simulator window drag",direction,delivered,from:y,to:scrollY})
        if (!delivered) nativeAvailable=false
        return delivered
    }
    const wait = async fn => {
        for (let n = 0; n < 600; n++) {
            const value = fn()
            if (value) return value
            await sleep(110)
        }
        throw Error("Wait timed out")
    }
    const snapshot = async name => {
        await send("render-state", name, {...sampleLayout(),inputs:[...inputs]})
        if (typeof tryNativeDrag !== "undefined" && ["orbit-ready","infographic","article-reverse-up","bottom-reverse-up"].includes(name)) {
            for(let n=0;n<14;n++) {
                if ((await fetch("/qa-done-"+name+".txt",{cache:"no-store"})).ok) break
                await sleep(320)
            }
        }
        await sleep(950)
    }
    let step = "guest-form"
    try {
        await send("render-boot","safari-loaded",{ua:navigator.userAgent,screen:[screen.width,screen.height],viewport:[visualViewport.width,visualViewport.height]})
        const initial = await wait(() => first("#admiral-guest-gate input[type=password]") || first('[data-phone-journey-cue="opening"]'))
        if(initial.tagName==="INPUT") {
            initial.value = fixtureEntry
            initial.dispatchEvent(new Event("input", {bubbles: true}))
            initial.form.requestSubmit()
        }
        await wait(() => !document.querySelector("#admiral-guest-gate"))
        sampleLayout()
        step = "opening"
        await wait(() => first('[data-phone-journey-cue="opening"]'))
        await snapshot("opening")
        for (const [cue, next] of [["opening","building"],["neighborhood","garden"],["garden","orbit-ready"]]) {
            step = next
            const element = await wait(() => first('[data-phone-journey-cue="'+cue+'"]'))
            const delivered=await drag(next,"down")
            if (!delivered || first('[data-phone-journey-cue="'+cue+'"]')) {
                inputs.push({name:next,kind:"scripted cue click"})
                element.click()
            }
            if (next === "orbit-ready") {
                await wait(() => sampleLayout().stage === "orbit" && sampleLayout().mask === "ready")
            } else {
                const target = next === "garden" ? "garden" : "neighborhood"
                await wait(() => first('[data-phone-journey-cue="'+target+'"]'))
            }
            await snapshot(next)
        }
        step = "infographic"
        const root = first("[data-admiral-homepage]")
        const camera = first("[data-orbit-render-canvas]") || root
        const r = camera.getBoundingClientRect()
        const x = r.left + r.width * .55, y = r.top + r.height * .67
        const makeTouch = clientY => new Touch({target:camera,identifier:9,clientX:x,clientY,pageX:x,pageY:clientY+scrollY})
        const emit = (name,delta) => {
            const touch = makeTouch(y + delta), down = name === "touchend" ? [] : [touch]
            camera.dispatchEvent(new TouchEvent(name, {bubbles:true,cancelable:true,touches:down,targetTouches:down,changedTouches:[touch]}))
        }
        const exitDelivered=await drag("exit-orbit","down")
        if (!exitDelivered || scrollY<40) try {
            inputs.push({name:"exit-orbit",kind:"scripted touch events"})
            emit("touchstart",0)
            await sleep(70)
            emit("touchmove",-26)
            await sleep(70)
            emit("touchmove",-100)
            await sleep(70)
            emit("touchend",-100)
            await sleep(1000)
        } catch {}
        const go = async (name, top) => {
            const before=scrollY, dir=top<before?"up":"down"
            if(name==="infographic" && scrollY>40) {
                await snapshot(name)
                return
            }
            if (name==="bottom-down") {
                for(let n=0;n<10 && nativeAvailable && scrollY<document.scrollingElement.scrollHeight-visualViewport.height-70;n++) await drag(name,"down")
            } else {
                await drag(name,dir)
            }
            const moved=dir==="down" ? scrollY>before+10 : scrollY<before-10
            if (!moved || (name==="bottom-down" && scrollY<document.scrollingElement.scrollHeight-visualViewport.height-70)) {
                inputs.push({name,kind:"scripted scrollTo"})
                scrollTo({top,behavior:"instant"})
            }
            await sleep(500)
            await snapshot(name)
        }
        await go("infographic", sampleLayout().article.documentTop - 90)
        await go("article-down", scrollY+1100)
        await go("article-reverse-up", Math.max(200,scrollY-460))
        await go("article-reverse-down", scrollY+520)
        await go("bottom-down", document.scrollingElement.scrollHeight)
        await go("bottom-reverse-up", scrollY - 350)
        await go("bottom-reverse-down", document.scrollingElement.scrollHeight)
        await send("render-finished", "complete", {})
    } catch (error) {
        await send("render-failed",step,{error:String(error), state:sampleLayout()})
    }
})()
