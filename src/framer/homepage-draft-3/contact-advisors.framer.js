// Run in the Admiral Park Framer project. The form and its destinations are separate.
{
    const { tree } = api
    const page = tree.get("XLriEYHai")
    const panel = tree.get("GF4nec1Dr")
    const tablet = "OxaKDOFJS"
    const phone = "wT6oWNPPp"
    const advisorsSection = "ertekesitok"
    const email = "info@admiralpark.hu"
    const headingColor = "var(--token-1b7bb1c4-3a89-4ec2-aee2-16abaf604d08)"
    const contactColor = "rgb(61, 91, 107)"
    const advisors = [
        {
            name: "Nagy Dominik",
            phone: "+36 30 375 7574",
            photo: "data:framer/asset-reference,Y5XbNilZweZtBf2lynfA0uOZEg.jpg?originalFilename=GDD.jpg&width=1920&height=1232",
            focusX: "60%",
        },
        {
            name: "Nagy György",
            phone: "+36 30 387 4677",
            photo: "data:framer/asset-reference,NBQVQTpa8ffnxZWKo7FwhDAgyk.jpg?originalFilename=Nagy-Gyorgy-Unique-Homes.jpg&width=1920&height=1536",
            focusX: "53%",
        },
    ]

    if (page?.path !== "/contact-page-draft" || panel?.name !== "agent-panel" ||
        tree.get("i2EV2vZBc")?.elementId !== "visszahivas")
        throw new Error("Expected the contact draft's advisor panel and callback form")

    const prefixes = ["", tablet, phone]
    const originalNodes = [panel.id, "Y6sISgiMC", "L4_9G9aZB", "YBiaj6M5K"]
    for (const prefix of prefixes) {
        for (const id of originalNodes) {
            if (!tree.get(prefix + id)) throw new Error(`Missing contact layer ${prefix + id}`)
        }
    }

    const stack = {
        layout: "stack", position: "relative", height: "auto", width: "1fr",
        stackDirection: "vertical", stackAlignment: "start", stackDistribution: "start",
    }
    const typography = { position: "relative", height: "auto", width: "1fr", fontName: "Montserrat" }

    function place(parent, type, id, name, attributes) {
        const existing = tree.get(parent.id).children?.find(child => child.name === name)
        if (existing && existing.type !== type) throw new Error(`Unexpected contact layer type for ${name}`)
        return existing ? tree.patch(existing.id, attributes) : tree.insert(type, id, { parent, name, ...attributes })
    }

    function contactLink(parent, id, name, label, href) {
        const link = place(parent, "FrameNode", id, name, {
            ...stack, minHeight: "44px", stackDistribution: "center", link: { href }, cursor: "pointer",
        })
        place(link, "RichTextNode", `${id}-label`, "contact-label", {
            ...typography, tag: "p", text: label, fontSize: "13px", fontWeight: 500,
            textColor: contactColor, lineHeight: "1.35em",
            textDecoration: "underline", textDecorationOffset: "3px",
        })
        return link
    }

    place(panel, "RichTextNode", "contact-advisors-heading", "advisors-heading", {
        ...typography, tag: "h2", text: "Értékesítőink", fontSize: "26px", fontWeight: 600,
        textColor: headingColor, lineHeight: "1.15em",
    })
    const list = place(panel, "FrameNode", "contact-advisors-list", "advisors-list", { ...stack, gap: "12px" })
    const profiles = advisors.map((advisor, index) => {
        const id = `contact-advisor-${index + 1}`
        const profile = place(list, "FrameNode", id, `advisor-${advisor.name}`, {
            ...stack, htmlTag: "article", stackDirection: "horizontal", stackAlignment: "center",
            gap: "12px", padding: "8px", radius: "20px",
            fill: "rgba(255,255,255,.57)", border: "1px solid rgba(101,139,160,.20)",
        })
        const photo = place(profile, "FrameNode", `${id}-portrait`, "advisor-portrait", {
            position: "relative", width: "86px", height: "118px", overflow: "clip", radius: "12px",
            fill: advisor.photo, fillImagePositionX: advisor.focusX, fillImagePositionY: "top", ariaHidden: true,
        })
        const info = place(profile, "FrameNode", `${id}-info`, "advisor-details", { ...stack, gap: "0px" })
        place(info, "RichTextNode", `${id}-name`, "advisor-name", {
            ...typography, tag: "h3", text: advisor.name, fontSize: "18px", fontWeight: 600,
            textColor: headingColor, lineHeight: "1.22em",
        })
        const tel = contactLink(info, `${id}-phone`, "advisor-phone", advisor.phone, `tel:${advisor.phone.replaceAll(" ", "")}`)
        const mail = contactLink(info, `${id}-email`, "advisor-email", email, `mailto:${email}`)
        return { profile, photo, tel, mail }
    })

    for (const prefix of prefixes) {
        tree.patch(prefix + panel.id, {
            stackDirection: "vertical", gap: "16px", elementId: advisorsSection,
            scrollTargetEnabled: true, scrollMarginTop: "88px",
        })
        tree.patch(`${prefix}Y6sISgiMC`, { visible: false })
        tree.patch(`${prefix}L4_9G9aZB`, { visible: false })
        tree.patch(`${prefix}YBiaj6M5K`, {
            name: "Értékesítőink · Admiral Park", $control__text: "Értékesítőink",
            $control__link: `${page.path}#${advisorsSection}`,
        })
    }

    tree.patch(tablet + list.id, { stackDirection: "horizontal" })
    for (const { profile, photo } of profiles) {
        tree.patch(phone + profile.id, { gap: "10px" })
        tree.patch(phone + photo.id, { width: "68px" })
    }

    console.log(JSON.stringify({ page: page.path, panel: panel.id, profiles: profiles.map(({ profile, photo, tel, mail }) => ({
        id: profile.id, photo: photo.id, tel: tel.link.href, mail: mail.link.href,
    })) }))
}
