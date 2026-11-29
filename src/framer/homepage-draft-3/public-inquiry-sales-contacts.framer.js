// @step Adding the sales contacts to the public inquiry page
const { tree } = api
const pageId = "augiA20Il"
const desktopId = "WQLkyLRf1"
const tabletId = "Ks6sPVsng"
const phoneId = "zGk_oA50r"
const contentId = "inhR9lgGq"
const heroId = "e2rfciVkx"
const formId = "FAJ0ekWp9"
const sectionName = "Értékesítőink · főoldal"
const jumpName = "Értékesítőink · főoldali hivatkozás"
const linkStyleId = "sbdlcgSAV"
const anchor = "ertekesitoink"
const ink = "#122c4e"
const accent = "#105ab5"
const email = "info@admiralpark.hu"

const people = [
    {
        key: "dominik",
        name: "Nagy Dominik",
        phone: "+36 30 375 7574",
        telephoneLink: "tel:+36303757574",
        portrait: "data:framer/asset-reference,Y5XbNilZweZtBf2lynfA0uOZEg.jpg?originalFilename=GDD.jpg&width=1920&height=1232",
        crop: "64%",
    },
    {
        key: "gyorgy",
        name: "Nagy György",
        phone: "+36 30 387 4677",
        telephoneLink: "tel:+36303874677",
        portrait: "data:framer/asset-reference,NBQVQTpa8ffnxZWKo7FwhDAgyk.jpg?originalFilename=Nagy-Gyorgy-Unique-Homes.jpg&width=1920&height=1536",
        crop: "54%",
    },
]

const stack = {
    layout: "stack",
    stackDirection: "vertical",
    stackDistribution: "start",
    stackAlignment: "start",
    position: "relative",
    width: "1fr",
    height: "auto",
}

function ensure(parent, type, key, attributes) {
    const current = tree.get(parent)?.children?.find(node => node.name === attributes.name)
    if (current) return tree.patch(current, attributes)
    return tree.insert(type, key, { parent, ...attributes })
}

function addText(parent, key, name, value, style) {
    return ensure(parent, "RichTextNode", key, {
        name,
        text: value,
        tag: "p",
        position: "relative",
        width: "1fr",
        height: "auto",
        fontName: "Inter",
        fontSize: "15px",
        lineHeight: "1.35em",
        textColor: ink,
        ...style,
    })
}

function addContactLink(parent, key, label, value, href) {
    const link = ensure(parent, "FrameNode", key, {
        ...stack,
        name: label,
        minHeight: "44px",
        stackDistribution: "center",
        overflow: "visible",
        link: { href, openInNewTab: false, smoothScroll: false },
    })
    addText(link, `${key}-label`, `${label} · szöveg`, value, {
        width: "1fr",
        fontWeight: 500,
        textColor: accent,
        textDecoration: "underline",
    })
}

const page = await tree.serialize(pageId, { depth: 1 })
if (page?.path !== "/" || !page.children?.some(node => node.id === desktopId) || !tree.get(contentId)) {
    throw new Error("The public inquiry page layout changed. Check the current page before running this patch.")
}

// Use the existing public page's vertical content wrapper. The inquiry form stays in its original hero.
tree.patch(contentId, { layout: "stack", stackDirection: "vertical", height: "auto" })
// Keep the viewport-sized composition while letting short windows scroll through the entire form.
for (const hero of [heroId, `${tabletId}${heroId}`]) {
    tree.patch(hero, { height: "auto", minHeight: "100vh", padding: "85px 0px 16px 0px" })
}
tree.patch(`${phoneId}${heroId}`, { height: "auto", minHeight: "96vh", padding: "55px 0px 20px 0px" })
tree.patch(`${phoneId}${formId}`, { width: "94%", maxWidth: "325px" })

const section = ensure(contentId, "FrameNode", "public-inquiry-sales-section", {
    ...stack,
    name: sectionName,
    elementId: anchor,
    scrollTargetEnabled: true,
    stackAlignment: "center",
    padding: "44px 28px 52px 28px",
    fill: "#f1f6ff",
    overflow: "clip",
})

const content = ensure(section, "FrameNode", "public-inquiry-sales-content", {
    ...stack,
    name: "Értékesítők tartalma",
    maxWidth: "1049px",
    gap: "20px",
})
const heading = addText(content, "public-inquiry-sales-heading", "Értékesítők címsora", "Értékesítőink", {
    tag: "h2",
    fontSize: "30px",
    fontWeight: 600,
    lineHeight: "1.2em",
})
const cards = ensure(content, "FrameNode", "public-inquiry-sales-cards", {
    ...stack,
    name: "Értékesítői kártyák",
    stackDirection: "horizontal",
    stackAlignment: "center",
    gap: "14px",
})

const cardNodes = []
for (const person of people) {
    const card = ensure(cards, "FrameNode", `public-inquiry-${person.key}-card`, {
        ...stack,
        name: `${person.name} · kártya`,
        stackDirection: "horizontal",
        stackAlignment: "center",
        gap: "16px",
        padding: "16px",
        radius: "24px",
        fill: "rgba(255, 255, 255, 0.78)",
        border: "1px solid rgba(26, 74, 128, 0.18)",
        overflow: "clip",
    })
    const image = ensure(card, "FrameNode", `public-inquiry-${person.key}-photo`, {
        name: `${person.name} · fotó`,
        position: "relative",
        width: "100px",
        height: "100px",
        fill: person.portrait,
        fillImagePositionX: person.crop,
        fillImagePositionY: "top",
        altText: person.name,
        overflow: "clip",
        radius: "12px",
    })
    const details = ensure(card, "FrameNode", `public-inquiry-${person.key}-details`, {
        ...stack,
        name: `${person.name} · elérhetőségek`,
        minWidth: "0px",
    })
    const title = addText(details, `public-inquiry-${person.key}-name`, `${person.name} · név`, person.name, {
        tag: "h3",
        fontSize: "21px",
        fontWeight: 600,
        lineHeight: "1.25em",
    })
    addContactLink(details, `public-inquiry-${person.key}-telephone`, "Telefonszám", person.phone, person.telephoneLink)
    addContactLink(details, `public-inquiry-${person.key}-email`, "E-mail", email, `mailto:${email}`)
    cardNodes.push({ card, image, title })
}

// This is a native, keyboard-accessible link. The project's existing Home layout is shared.
const jump = ensure(desktopId, "RichTextNode", "public-inquiry-sales-jump", {
    name: jumpName,
    text: "Értékesítőink ↓",
    tag: "p",
    position: "absolute",
    top: "28px",
    right: "48px",
    width: "auto",
    height: "auto",
    fontName: "Inter",
    fontSize: "15px",
    fontWeight: 500,
    lineHeight: "44px",
    linkStylePreset: linkStyleId,
    link: { href: `/#${anchor}`, openInNewTab: false, smoothScroll: false },
    zIndex: 9,
})

function overridePhone(node, attributes) {
    const replica = tree.get(`${phoneId}${node.id}`)
    if (!replica) throw new Error(`Phone layout is missing the inherited layer ${node.name}`)
    tree.patch(replica, attributes)
}

overridePhone(section, { padding: "32px 18px 38px 18px" })
overridePhone(content, { gap: "14px" })
overridePhone(heading, { fontSize: "25px", lineHeight: "30px" })
overridePhone(cards, { stackDirection: "vertical", gap: "10px" })
overridePhone(jump, { top: "16px", right: "24px", fontSize: "14px" })
for (const { card, image, title } of cardNodes) {
    overridePhone(card, { padding: "12px", gap: "12px" })
    overridePhone(image, { width: "76px", height: "76px" })
    overridePhone(title, { fontSize: "19px", lineHeight: "24px" })
}

const snippetName = "Public inquiry · sales contact link"
const styles = `<style>
body:has([data-framer-name="${jumpName}"]) [data-framer-name="Header || Appear"] [data-framer-name="Left"],
body:has([data-framer-name="${jumpName}"]) [data-framer-name="Header || Appear"] a[href="tel:+36303757574"] {
    visibility: hidden;
    pointer-events: none;
}
[data-framer-name="${jumpName}"] a,
a[data-framer-name="${jumpName}"] { color: ${accent} !important; }
</style>`
const snippetAttributes = { name: snippetName, code: styles, placement: "headStart", pageIds: [pageId] }
const snippet = tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === snippetName)
if (snippet) tree.patch(snippet, snippetAttributes)
else tree.insert("CustomCodeNode", "public-inquiry-sales-link-style", snippetAttributes)

for (const breakpoint of [desktopId, tabletId, phoneId]) await tree.screenshot(breakpoint)
