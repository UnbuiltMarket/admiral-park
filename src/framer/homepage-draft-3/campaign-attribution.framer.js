// Carry campaign labels through the inquiry journey without visitor storage.
{
    const { tree } = api
    const pages = [
        ["HQgOOegzF", "/"], ["kbkbxs570", "/listview-draft"], ["ZmD0CLV3Z", "/bemutato-draft"],
        ["A8W8FsOjk", "/page"], ["XLriEYHai", "/contact-page-draft"],
    ]
    for (const [id, expectedPath] of pages) {
        if (tree.get(id)?.path !== expectedPath) throw new Error("An Admiral Park inquiry route has changed")
    }

    function carryCampaign(paths, campaignFields) {
        const key = Symbol.for("admiralpark:campaign-attribution")
        if (window[key]) return
        window[key] = true
        const routes = new Set(paths)
        const contactPath = "/contact-page-draft"
        const route = pathname => pathname.replace(/\/+$/, "") || "/"
        const campaign = new Map()

        function firstCampaign(url) {
            if (campaign.size || !routes.has(route(url.pathname))) return
            for (const field of campaignFields) {
                const values = url.searchParams.getAll(field)
                for (const raw of values) {
                    const value = raw.trim()
                    if (!value || value.length > 160 || /[\u0000-\u001F\u007F]/u.test(value)) continue
                    campaign.set(field, value)
                    break
                }
            }
        }

        function applyCampaign(url) {
            if (!campaign.size) return false
            let changed = false
            for (const field of campaignFields) {
                const value = campaign.get(field)
                const existing = url.searchParams.getAll(field)
                if (value === undefined) {
                    if (!existing.length) continue
                    url.searchParams.delete(field)
                } else {
                    if (existing.length === 1 && existing[0] === value) continue
                    url.searchParams.set(field, value)
                }
                changed = true
            }
            return changed
        }

        function syncPage() {
            const url = new URL(location.href)
            firstCampaign(url)
            if (routes.has(route(url.pathname)) && applyCampaign(url)) {
                history.replaceState(history.state, "", url)
            }
        }

        function carryLink(event) {
            const anchor = event.composedPath().find(node => node instanceof HTMLAnchorElement && node.hasAttribute("href"))
            if (!anchor || anchor.hasAttribute("download")) return
            const target = new URL(anchor.href, location.href)
            if (target.origin !== location.origin || !routes.has(route(target.pathname))) return
            firstCampaign(new URL(location.href))
            if (applyCampaign(target)) anchor.href = target.href
        }

        function callbackFields(form) {
            if (route(location.pathname) !== contactPath || !(form instanceof HTMLFormElement) ||
                !form.querySelector("[data-admiral-form-favourites]")) return []
            firstCampaign(new URL(location.href))
            return campaign
        }

        // Native form serialization sees the fields before Framer handles submit.
        window.addEventListener("submit", event => {
            const form = event.target
            for (const [field, value] of callbackFields(form)) {
                let input = form.elements.namedItem(field)
                if (!input) {
                    input = document.createElement("input")
                    input.type = "hidden"
                    input.name = field
                    form.append(input)
                }
                if (input instanceof HTMLInputElement) input.value = value
            }
        }, true)
        document.addEventListener("formdata", event => {
            for (const [field, value] of callbackFields(event.target)) event.formData.set(field, value)
        }, true)

        for (const event of ["pointerdown", "click", "auxclick", "contextmenu"])
            window.addEventListener(event, carryLink, true)
        window.addEventListener("pageshow", syncPage)
        window.addEventListener("popstate", syncPage)
        window.navigation?.addEventListener("navigatesuccess", syncPage)
        document.addEventListener("framer:pageview", syncPage)
        syncPage()
    }

    const name = "Admiral Park campaign context for inquiry"
    const campaignFields = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "utm_source_platform"]
    const attributes = {
        name, placement: "headEnd", loadMode: "once", pageIds: pages.map(([id]) => id),
        code: "<script>(" + carryCampaign.toString() + ")(" +
            JSON.stringify(pages.map(([, pathname]) => pathname)) + "," +
            JSON.stringify(campaignFields) + ")</script>",
    }
    const existing = tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === name)
    if (existing) tree.patch(existing.id, attributes)
    else tree.insert("CustomCodeNode", "admiral-campaign-attribution", { parent: tree.root.id, ...attributes })
}
