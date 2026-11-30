import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { runInNewContext } from "node:vm"

const program = await readFile(new URL("../src/framer/homepage-draft-3/tour-startup.framer.js", import.meta.url), "utf8")
function install(path) {
    const page = { id: "HQgOOegzF", path }
    let script
    runInNewContext(program, { api: { tree: {
        get: () => page, getNodesOfTypes: () => [], root: { id: "root" },
        insert: (_type, _name, attrs) => { script = attrs.code.slice("<script>".length, -"</script>".length) },
    } } })
    return script
}

function visit({ route = "/homepage-draft-3", pathname = route, offset = 0, hash = "", back = false, locked = false, ready = false } = {}) {
    const window = new EventTarget()
    const root = {
        dataset: { homepageStage: "opening", journeyInputReady: String(ready) },
        getBoundingClientRect: () => ({ left: 0, top: -offset, right: 1280, bottom: 730 - offset, width: 1280, height: 730 }),
    }
    let expire
    const ctx = {
        window, AbortController, scrollY: offset, innerWidth: 1280, innerHeight: 730,
        location: { pathname, hash },
        performance: { now: () => 100, getEntriesByType: () => [{ type: back ? "back_forward" : "reload" }] },
        document: { documentElement: { hasAttribute: () => locked }, querySelectorAll: () => [root] },
        setTimeout: callback => { expire = callback; return 1 }, clearTimeout() {},
    }
    runInNewContext(install(route), ctx)
    function input(type = "wheel", fields = {}) {
        const event = Object.assign(new Event(type, { cancelable: true }), {
            deltaX: 0, deltaY: 120, deltaMode: 0, clientX: 640, clientY: 365, ...fields,
        })
        window.dispatchEvent(event)
        return event.defaultPrevented
    }
    return { window, input, expire: () => expire() }
}

test("the first wheel is held at the aligned opening and handed to the mounted tour once", () => {
    const visitState = visit()
    assert.equal(visitState.input(), true)
    assert.equal(visitState.input("wheel", { deltaY: 780 }), true)
    assert.equal(visitState.window.admiralTourStartup.take(), 900)
    assert.equal(visitState.window.admiralTourStartup, undefined)
    assert.equal(visitState.input(), false)
})

test("an unmounted tour releases input after the deadline", () => {
    const visitState = visit()
    assert.equal(visitState.input(), true)
    visitState.expire()
    assert.equal(visitState.input(), false)
})

test("the promoted homepage buffers the first gesture only at the root and after the guest gate opens", () => {
    const home = visit({ route: "/" })
    assert.equal(home.input(), true)
    assert.equal(home.window.admiralTourStartup.take(), 120)
    assert.equal(visit({ route: "/", locked: true }).input(), false)
    assert.equal(visit({ route: "/", hash: "#orbit" }).input(), false)
    assert.equal(visit({ route: "/", pathname: "/homepage-draft-3" }).window.admiralTourStartup, undefined)
})

test("article scroll, history restoration, guest gate, direct entry and ready players keep their input", () => {
    for (const options of [{offset: 600}, {hash:"#orbit"}, {back:true}, {locked:true}, {ready:true}])
        assert.equal(visit(options).input(), false)
})

test("keyboard start and a forward swipe survive hydration; pinch and horizontal wheel remain native", () => {
    const keyboard = visit()
    assert.equal(keyboard.input("keydown", {key:"PageDown"}), true)
    assert.equal(keyboard.window.admiralTourStartup.take(), Infinity)
    const phone = visit()
    assert.equal(phone.input("touchstart", {touches:[{clientX:20,clientY:290}]}), false)
    assert.equal(phone.input("touchmove", {touches:[{clientX:20,clientY:130}]}), true)
    assert.equal(phone.window.admiralTourStartup.take(), 160)
    const trackpad = visit()
    assert.equal(trackpad.input("wheel", {ctrlKey:true}), false)
    assert.equal(trackpad.input("wheel", {deltaX:200}), false)
    assert.equal(trackpad.window.admiralTourStartup.take(), 0)
})
