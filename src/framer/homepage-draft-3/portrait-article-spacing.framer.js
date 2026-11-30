// The registered tour height is stable while the visitor reads the homepage.
{
    const { tree } = api
    const home = tree.get("HQgOOegzF")
    const article = "Helyszín, kert és műszaki adatok"
    const photo = "Balatonfüred a magasból · kép"
    if (home?.path !== "/" || tree.get("g3xDdWfSxZKt1dV5Za")?.name !== article ||
        tree.get("g3xDdWfSxFZ7RoERSc")?.name !== photo) throw new Error("Homepage article layout changed")

    const name = "Admiral Park · Portrait article spacing"
    const code = `<style>
@media (max-width: 767px) and (orientation: portrait) {
    [data-framer-name="${article}"] [data-framer-name="helyszin"] { padding-top: 18px !important; }
    /* Size this editorial photo to its column so Safari's toolbars cannot move the sections below it. */
    [data-framer-name="${article}"] [data-framer-name="${photo}"] { height: clamp(340px, 93vw, 500px) !important; }
}
</style>`
    const existing = tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === name)
    const settings = { pageIds: [home.id], placement: "headEnd", loadMode: "once", code }
    if (existing) tree.patch(existing, settings)
    else tree.insert("CustomCodeNode", "admiral-portrait-article-spacing", { parent: tree.root, name, ...settings })
}
