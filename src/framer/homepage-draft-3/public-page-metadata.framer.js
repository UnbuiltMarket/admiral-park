// Set public page metadata and retain the current preview/indexing choices.
{
    const { tree } = api
    const fields = [
        ["kbkbxs570", "/listview-draft", "Lakáslista | Admiral Park Balatonfüred",
            "Böngéssze az Admiral Park balatonfüredi lakásait, hasonlítsa össze az alaprajzokat, és mentse el kedvenceit."],
        ["A8W8FsOjk", "/page", "Aktuális | Admiral Park Balatonfüred",
            "Friss hírek és újdonságok az Admiral Park balatonfüredi lakóparkjáról és az Aranyhíd sétány környékéről."],
        ["kepPPkXui", "/adatkezelesitajekoztato", "Adatkezelési tájékoztató | Admiral Park",
            "Az Admiral Park weboldalához és kapcsolatfelvételi űrlapjához kapcsolódó adatkezelési tájékoztató."],
    ]
    for (const [id, expectedPath] of [...fields, ["HQgOOegzF", "/"], ["SGgRuv2Z0", "/404"], ["s88nk7y5V", "/logos"]]) {
        if (tree.get(id)?.path !== expectedPath) throw new Error("An Admiral Park metadata route has changed")
    }
    const aerialRender = tree.get("Y2nVwiCQF")?.fill
    if (typeof aerialRender !== "string" || !aerialRender.startsWith("data:framer/asset-reference,evs4FiKQoWZjM2XVXE2cJr2cRs.webp"))
        throw new Error("The verified project aerial render has changed")

    tree.patch(tree.root.id, {
        "metadata.description": "Ismerje meg az Admiral Park balatonfüredi lakásait, az Aranyhíd sétány környékét és a kapcsolatfelvételi lehetőségeket.",
        "metadata.socialImage": aerialRender,
    })
    tree.patch("HQgOOegzF", { "metadata.socialImage": aerialRender })
    for (const [id, , title, description] of fields) {
        tree.patch(id, { "metadata.title": title, "metadata.description": description })
    }
    tree.patch("s88nk7y5V", { "metadata.noIndex": true, "metadata.noIndexSite": true })

    const errorCopy = new Map([
        ["[FOUR-O-FOUR] //THERE IS NOTHING HERE UNFORTUNATELY", "[404] // AZ OLDAL NEM TALÁLHATÓ"],
        ["GO BACK HOME", "VISSZA A KEZDŐLAPRA"],
    ])
    const white = tree.get("qvfKU1TuR").textColor
    const returnLink = "IFBBjVXRr"
    const errorNodes = [...tree.walk("SGgRuv2Z0")].filter(node => node.type === "RichTextNode")
    for (const node of errorNodes) {
        const translated = errorCopy.get(node.text)
        const copy = translated || node.text
        if (![...errorCopy.values()].includes(copy)) continue
        if (translated) tree.replaceText(node.id, node.text, translated)
        const style = { textColor: white }
        if (node.link?.href === "/") style.linkStylePreset = returnLink
        tree.patch(node.id, style)
    }
}
