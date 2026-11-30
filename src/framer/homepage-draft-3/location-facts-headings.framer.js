// Give the intro's location facts an h2 and keep the two subheadings at h3.
const path = "AdmiralLocationFacts.tsx"
const { source } = await api.files.read(path)
const changes = [
    [".ap-infographic :is(h3,h4,p,figure)", ".ap-infographic :is(h2,h3,p,figure)"],
    [".ap-infographic h3{font-weight:580", ".ap-infographic h2{font-weight:580"],
    [".ap-infographic h4{font:500", ".ap-infographic h3{font:500"],
    [".ap-promenade-head h4{max-width:16ch}", ".ap-promenade-head h3{max-width:16ch}"],
    ["<h4 id={titleId}>Az Aranyhíd sétány bővítése</h4>", "<h3 id={titleId}>Az Aranyhíd sétány bővítése</h3>"],
    ["<h3>A környék fejlesztése</h3>", "<h2>A környék fejlesztése</h2>"],
    ["<h4>A strand bejárata</h4>", "<h3>A strand bejárata</h3>"],
]
const patch = changes.map(([previous, next]) => {
    const line = source.split("\n").find(value => value.includes(previous))
    if (line) return "@@\n-" + line + "\n+" + line.replace(previous, next) + "\n"
    if (!source.includes(next)) throw new Error("Expected location facts source around " + previous)
    return ""
}).join("")
if (patch) {
    const result = await api.files.applyPatch(path, patch)
    if (result.diagnostics.length) throw new Error(result.diagnostics.join("\n"))
}
