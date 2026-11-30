// Reapply to the published homepage project after its route migration.
{
    const { tree } = api
    if (tree.get("HQgOOegzF")?.path !== "/") throw new Error("Unexpected homepage")
    const set = (id, props) => {
        const node = tree.get(id)
        if (!node) throw new Error("Missing accessibility target " + id)
        if (Object.entries(props).some(([key, value]) => node[key] !== value)) tree.patch(id, props)
    }

    for (const id of ["Cq7hXT17n", "g3xDdWfSx", "Zj1ALIWgR", "nL1dGFxHF"]) set(id, { htmlTag: "main" })
    for (const id of ["IjtlGJfeg", "U8TfSeKdQ"]) set(id, { ariaRole: "img" })
    const title = tree.get("v:a9wxflcMb:0:0")
    if (title?.text !== "ADATKEZELÉSI TÁJÉKOZTATÓ") throw new Error("Privacy title moved")
    set("v:a9wxflcMb:0", { tag: "h1" })

    for (const node of tree.walk("dU4C_Dzxh")) {
        if (node.name === "Mobile menu toggle" && node.htmlTag === "button") set(node.id, { ariaRole: "button" })
    }

    const keyboard = tree.get("zTteZlswu")
    if (keyboard?.name !== "Admiral Park keyboard navigation") throw new Error("Missing shared navigation script")
    function nameLinks() {
        for (const nav of document.querySelectorAll(namedNavigation)) {
            const dock = nav.querySelector('[data-framer-name="Tour links"]')
            for (const link of nav.querySelectorAll('a[data-framer-name="Black"], [data-framer-name="Tour links"] a[data-framer-name="Black - Hover"]')) {
                const copies = Array.from(link.querySelectorAll("p"))
                const text = copies[0]?.textContent?.trim()
                if (!text) continue
                for (const copy of copies.slice(1)) {
                    if (copy.textContent.trim() === text && copy.getAttribute("aria-hidden") !== "true") {
                        copy.setAttribute("aria-hidden", "true")
                    }
                }
                // The dock's clipped rolling copy is decorative. Name the link from its text.
                if (dock?.contains(link)) {
                    link.removeAttribute("aria-label")
                } else if (link.getAttribute("aria-label") !== text) {
                    link.setAttribute("aria-label", text)
                }
            }
            const toggle = nav.querySelector('[data-framer-name="Mobile menu toggle"]')
            if (!toggle) continue
            if (toggle.tagName !== "BUTTON") toggle.setAttribute("role", "button")
            const links = nav.querySelector('[data-framer-name="Mobile menu links"]')
            if (links) {
                if (!links.id) {
                    let serial = 1
                    while (document.getElementById("admiral-menu-links-" + serial)) serial++
                    links.id = "admiral-menu-links-" + serial
                }
                if (toggle.getAttribute("aria-controls") !== links.id) toggle.setAttribute("aria-controls", links.id)
            } else {
                toggle.removeAttribute("aria-controls")
            }
        }
    }

    function activateDrawerToggle(button) {
        if (!button) return
        // Framer's tap gesture on this control responds to an Enter press and release.
        for (const type of ["keydown", "keyup"]) {
            button.dispatchEvent(new KeyboardEvent(type, {
                key: "Enter", code: "Enter", bubbles: true, cancelable: true,
            }))
        }
    }

    function connectDrawerSpaceKeys() {
        let pressed = null
        function spaceToggle(event) {
            const target = event.target
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
                !(target instanceof HTMLDivElement) || document.activeElement !== target ||
                !target.matches('[data-framer-name="Mobile menu toggle"][role="button"]') ||
                !target.matches(opener + "," + closer) || !target.closest(namedNavigation) ||
                target.getAttribute("aria-disabled") === "true") return null
            return target
        }

        document.addEventListener("keydown", event => {
            if (event.key !== " ") return
            const toggle = spaceToggle(event)
            if (!toggle) return
            event.preventDefault()
            event.stopPropagation()
            if (!event.repeat) pressed = toggle
        }, true)
        document.addEventListener("keyup", event => {
            if (event.key !== " ") return
            const armed = pressed
            const toggle = spaceToggle(event)
            pressed = null
            if (!toggle) return
            event.preventDefault()
            event.stopPropagation()
            if (armed !== toggle) return
            if (dialog?.contains(toggle) && toggle.matches(closer)) restore = true
            activateDrawerToggle(toggle)
        }, true)
        document.addEventListener("focusout", event => {
            if (pressed === event.target) pressed = null
        })
        window.addEventListener("blur", () => { pressed = null })
    }

    const source = keyboard.code
    const start = source.indexOf("function nameLinks()")
    const end = source.indexOf("function sync()", start)
    if (start < 0 || end < start || source.indexOf("function nameLinks()", start + 1) >= 0) throw new Error("Navigation script changed")
    let code = source.slice(0, start) + nameLinks.toString() + "\n\n        " + source.slice(end)
    // Framer can reuse the closed nav element when swapping to the open variant.
    // Place dialog semantics on the neutral component wrapper surrounding the nav.
    const findPanel = ".find(node => node && rendered(node) && node.querySelector(closer))"
    const host = '?.closest(\'[data-framer-name="Header || Appear"]\')'
    if (!code.includes(findPanel + host)) {
        if (code.split(findPanel).length !== 2) throw new Error("Mobile panel lookup changed")
        code = code.replace(findPanel, findPanel + host)
    }

    const escapeActivation = [
        "// Trigger the same keyboard activation as the visible close control.",
        'for (const type of ["keydown", "keyup"]) {',
        "button?.dispatchEvent(new KeyboardEvent(type, {",
        'key: "Enter", code: "Enter", bubbles: true, cancelable: true,',
        "}))",
        "}",
    ]
    if (!code.includes("activateDrawerToggle(button)\n                return")) {
        const start = code.indexOf(escapeActivation[0])
        if (start < 0 || !code.slice(start).replace(/\s+/g, " ").startsWith(escapeActivation.join(" "))) {
            throw new Error("Mobile drawer Escape activation changed")
        }
        const end = code.indexOf("\n                return", start)
        if (end < 0) throw new Error("Mobile drawer Escape return moved")
        code = code.slice(0, start) + "activateDrawerToggle(button)" + code.slice(end)
    }
    const keydown = 'document.addEventListener("keydown", event => {\n            if (!dialog) return'
    const keyHandler = code.indexOf(keydown)
    const spaceStart = code.indexOf("function activateDrawerToggle(button)")
    if (keyHandler < 0 || spaceStart > keyHandler) throw new Error("Mobile drawer keyboard handler moved")
    code = code.slice(0, spaceStart < 0 ? keyHandler : spaceStart) +
        activateDrawerToggle.toString() + "\n\n        " +
        connectDrawerSpaceKeys.toString() + "\n        connectDrawerSpaceKeys()\n        " +
        code.slice(keyHandler)
    set(keyboard.id, { code })

    const privacyName = "Admiral Park · Privacy contact contrast"
    const privacyStyle = { pageIds: ["kepPPkXui"], placement: "headEnd", loadMode: "once",
        code: '<style>a.framer-text[href^="tel:"] { --framer-link-text-color: #165580; color: #165580 !important; }</style>' }
    const existing = tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === privacyName)
    if (existing) tree.patch(existing.id, privacyStyle)
    else tree.insert("CustomCodeNode", "admiral-privacy-phone-contrast", { parent: tree.root, name: privacyName, ...privacyStyle })
}
