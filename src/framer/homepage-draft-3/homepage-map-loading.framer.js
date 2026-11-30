// The tour homepage owns the deferred maps. The introduction maps keep their current behavior.
const homepage = api.tree.get("HQgOOegzF")
if (homepage?.path !== "/") throw new Error("Expected the published tour homepage")
for (const id of ["ZwHPDKX1T", "g3xDdWfSxZwHPDKX1T"]) {
    const map = api.tree.get(id)
    if (map?.component !== "codeFile/oeDwOcA:default" || map?.$control__content !== "area")
        throw new Error("Expected the homepage location map at " + id)
    api.tree.patch(id, { $control__deferMap: true })
}
