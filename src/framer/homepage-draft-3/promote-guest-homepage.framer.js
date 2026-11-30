// Promote the reviewed homepage in place. Run this as a Framer program before publishing.
const { tree, files } = api
const home = "HQgOOegzF"
const inquiry = "augiA20Il"
const preview = "/homepage-draft-3"
const archive = "/lead-capture-archive"
const legacyTemplate = "sC_U78BQD"
const tourTemplate = "p4cXKp6DX"
const fromPreview = tree.get(home)?.path === preview && tree.get(inquiry)?.path === "/"
const promoted = tree.get(home)?.path === "/" && tree.get(inquiry)?.path === archive
if (!fromPreview && !promoted) throw new Error("The expected guest and inquiry homepage routes were not found")
if (tree.get(home)?.$layoutTemplateId !== tourTemplate) throw new Error("The guest homepage has an unexpected template")
const editorNames = [[home, "Homepage Draft 3", "Home"], [inquiry, "Home", "Lead capture (archived)"]]
if (editorNames.some(([id, before, after]) => ![before, after].includes(tree.get(id)?.name)))
    throw new Error("The homepage editor names have changed")
if (tree.getNodesOfTypes("WebPageNode").some(page => page.path === archive && page.id !== inquiry))
    throw new Error("The inquiry archive path is already in use")

function replaceKnown(source, before, after, name) {
    if (source.includes(after)) return source
    if (!source.includes(before)) throw new Error(`Unexpected ${name} code`)
    return source.replace(before, after)
}

const pathCheck = 'location.pathname.replace(/[/]+$/, "")'
const routeGuard = path => `(${path}.replace(/[/]+$/, "") || "/")`
const snippets = [
    ["LKracXcsZ", "Orbit destination", [['content="/homepage-draft-3"', 'content="/"']]],
    ["M1rMAczgB", "guest gate", [
        ['const route = "/homepage-draft-3";', 'const route = "/";'],
        [`${pathCheck} === route`, `${routeGuard('location.pathname')} === route`],
    ]],
    ["lmLzt1Uzu", "phone story", [[`${pathCheck} === "/homepage-draft-3"`, `${routeGuard('location.pathname')} === "/"`]]],
    ["uqfuaMv3t", "tour startup", [['path.replace(/[/]+$/, "") !== "/homepage-draft-3"', `${routeGuard('path')} !== "/"`]]],
].map(([id, name, replacements]) => {
    const node = tree.get(id)
    if (node?.type !== "CustomCodeNode" || !node.pageIds?.includes(home) || !node.code)
        throw new Error(`Missing the guest homepage’s ${name} snippet`)
    const code = replacements.reduce((source, [before, after]) => replaceKnown(source, before, after, name), node.code)
    return { node, code }
})

const variants = ["x5whu27Ce", "RBw5RGsxX", "otenexeuQ"]
const linkControl = "$control__h5DL13tDk"
for (const variant of variants) {
    if (![preview, "/"].includes(tree.get(`${variant}e4LTwxaux`)?.link?.href) ||
        ![preview, "/"].includes(tree.get(`${variant}xTlmQkqh9`)?.[linkControl]) ||
        ![`${preview}#orbit`, "/#orbit"].includes(tree.get(`${variant}eBheKMp04`)?.[linkControl]))
        throw new Error(`Unexpected Home or 3D links in navigation variant ${variant}`)
}

const archivePages = [[inquiry, archive], ["s88nk7y5V", "/logos"], ["kepPPkXui", "/adatkezelesitajekoztato"]]
if (archivePages.some(([id, path]) => tree.get(id)?.path !== (fromPreview && id === inquiry ? "/" : path)))
    throw new Error("The pages using the previous homepage template changed")
const goHome = ["o2X_KMIs3", "gm6uI8Ie2o2X_KMIs3", "v22PWy8jHo2X_KMIs3"]
if (goHome.some(id => tree.get(id)?.type !== "RichTextNode")) throw new Error("Missing the 404 homepage links")
const redirects = tree.getNodesOfTypes("RedirectNode").filter(node => node.from === preview)
if (redirects.length > 1) throw new Error("The previous guest path has more than one redirect")

const file = "DesktopTourNavigation.tsx"
const navigation = (await files.read(file)).source
const desktop = replaceKnown(navigation,
    'const keepOpen = page === "/homepage-draft-3" || isIntroduction',
    'const keepOpen = page === "" || page === "/homepage-draft-3" || isIntroduction', "desktop navigation")
if (desktop !== navigation && (await files.write(file, desktop)).diagnostics?.length)
    throw new Error("The desktop navigation component did not compile cleanly")

if (fromPreview) tree.changeHomePage({ newPage: home, oldHomePagePath: archive })
if (tree.get(home)?.path !== "/" || tree.get(inquiry)?.path !== archive)
    throw new Error("The homepage swap did not complete")
for (const [id, , name] of editorNames) {
    if (tree.get(id).name !== name) tree.patch(id, { name })
}
for (const [pageId] of archivePages) {
    if (tree.get(pageId).$layoutTemplateId !== legacyTemplate) tree.patch(pageId, { layoutTemplate: legacyTemplate })
}
if (!tree.get(inquiry).draft) tree.patch(inquiry, { draft: true })

for (const { node, code } of snippets) {
    if (node.code !== code) tree.patch(node.id, { code })
}
for (const variant of variants) {
    const logo = tree.get(`${variant}e4LTwxaux`)
    if (logo.link.href !== "/") tree.patch(logo.id, { link: { ...logo.link, href: "/" } })
    for (const [id, target] of [[`${variant}xTlmQkqh9`, "/"], [`${variant}eBheKMp04`, "/#orbit"]]) {
        if (tree.get(id)[linkControl] !== target) tree.patch(id, { [linkControl]: target })
    }
}
for (const id of goHome) {
    const node = tree.get(id)
    if (node.link?.href === archive) tree.patch(id, { link: { ...node.link, href: "/" } })
    for (const run of tree.walk(id)) {
        if (run.type === "TextRun" && run.link?.href === archive)
            tree.patch(run.id, { link: { ...run.link, href: "/" } })
    }
}

// A Framer redirect supplies a plain destination so the browser can carry the fragment forward.
const redirect = redirects[0]
if (!redirect) tree.insert("RedirectNode", "admiral-review-home-redirect", { parent: tree.root.id, from: preview, to: "/" })
else if (tree.get(redirect.id)?.to !== "/") tree.patch(redirect.id, { to: "/" })

return { homepage: "/", inquiryArchive: archive, redirectFrom: preview, gateRetained: true }
