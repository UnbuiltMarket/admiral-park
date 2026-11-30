// Preserve each instance's choice of summary or detail data across its breakpoints.
{
    const { tree } = api
    const root = "https://raw.githubusercontent.com/UnbuiltMarket/admiral-park/main/data/"
    const names = ["apartments.json", "apartment-details.json"]
    const snapshot = []
    for (const page of tree.getNodesOfTypes("WebPageNode")) {
        if (page.draft) continue
        for (const instance of tree.walk(page)) {
            if (instance.type !== "ComponentInstanceNode") continue
            for (const key of ["$control__dataUrl", "$control__detailDataUrl", "$control__apartmentDataUrl"]) {
                const file = names.find(name => instance[key] === root + name)
                if (file) snapshot.push([instance.id, key, root + "public/" + file])
            }
        }
    }
    for (const [id, key, url] of snapshot) tree.patch(id, { [key]: url })
    for (const [id, key, file] of [
        ["GaO3lgLgx", "$control__apartmentDataUrl", "apartments.json"],
        ["GaO3lgLgx", "$control__detailDataUrl", "apartment-details.json"],
        ["lpTXCEEr5", "$control__dataUrl", "apartment-details.json"],
    ]) {
        if (tree.get(id)?.[key] !== root + "public/" + file) throw new Error("Inventory control did not migrate: " + id)
    }
}
