// Reuse the opening frame across the access screen and the first sequence.
{
    const node = api.tree.get("M1rMAczgB")
    if (node?.name !== "Admiral Park · Draft 3 guest access") throw new Error("Access screen moved")
    const source = node.code
    if (!source.includes("data-guest-opening-image")) {
        const desktop = source.match(/--review-photo: url\("([^"]+seq01-start\.webp)"\)/)?.[1]
        const phone = source.match(/--review-photo: url\("([^"]+lake-opening-still\.webp)"\)/)?.[1]
        if (!desktop || !phone) throw new Error("Opening image URLs changed")
        const avif = "https://framerusercontent.com/images/sxlVxZ6PtNJDscul3QBquRGeK0k.avif"
        const portrait = "(max-width: 767px) and (orientation: portrait)"
        const previousPhoto = '<div data-guest-photo aria-hidden="true"></div>'
        if (source.split(previousPhoto).length !== 2) throw new Error("Access screen photo changed")
        // Match the request mode of each underlying sequence poster on first load.
        const photo = '<div data-guest-photo aria-hidden="true"><picture><source media="' + portrait +
            '" srcset="' + phone + '"><source type="image/avif" srcset="' + avif +
            '"><img data-guest-opening-image alt="" \' + (matchMedia("' + portrait +
            '").matches ? "" : "crossorigin=anonymous") + \' src="' + desktop + '"></picture></div>'
        const css = `
html[data-admiral-guest-locked] body > :not(#admiral-guest-gate) * { font-family: system-ui, sans-serif !important; }
#admiral-guest-gate [data-guest-opening-image] { position: absolute; inset: -4px; width: calc(100% + 8px); height: calc(100% + 8px); object-fit: cover; filter: blur(2px); }
#admiral-guest-gate [data-guest-photo]::before { background: linear-gradient(160deg, rgb(8 33 54 / 6%), rgb(10 32 50 / 12%)); z-index: 1; }
@media (max-width: 767px) and (orientation: portrait) { #admiral-guest-gate [data-guest-opening-image] { object-position: center bottom; } }
`
        const code = source.replace(previousPhoto, photo).replace("</style>", css + "</style>")
        api.tree.patch(node, { code })
    }
}
