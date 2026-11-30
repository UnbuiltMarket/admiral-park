// Keep the logo and rolling dock copy semantics in the authored elements.
// The shared keyboard snippet is maintained in live-accessibility.framer.js.
{
    const { tree } = api
    const inquiry = tree.get("XLriEYHai")
    const logo = tree.get("EI7Gf7tyD")
    const link = tree.get("GjDDh8giF")
    const original = tree.get("KgXuvjlxn")
    const rollingCopy = tree.get("m71yJ_zVj")
    if (inquiry?.path !== "/contact-page-draft" || logo?.type !== "IconNode" ||
        logo.$scopeId !== inquiry.id || logo.ariaLabel !== "Admiral Park Balatonfüred") {
        throw new Error("Inquiry closing logo moved")
    }
    if (link?.type !== "ComponentNode" || original?.type !== "RichTextNode" ||
        rollingCopy?.type !== "RichTextNode" || rollingCopy.$scopeId !== link.id ||
        original.text?.id !== rollingCopy.text?.id) {
        throw new Error("Rolling link text layers changed")
    }
    if (logo.ariaRole !== "img") tree.patch(logo.id, { ariaRole: "img" })
    if (rollingCopy.ariaHidden !== true) tree.patch(rollingCopy.id, { ariaHidden: true })
}
