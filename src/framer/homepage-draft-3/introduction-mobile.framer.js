const introduction = api.tree.getNodesOfTypes("WebPageNode").find(node => node.path === "/bemutato-draft")
if (!introduction) throw new Error("The Introduction draft was not found")

const name = "Admiral Park · Introduction mobile layout"
const code = `<style>
@media (max-width: 809px), (pointer: coarse) and (max-width: 1000px) and (max-height: 550px) {
    [data-framer-name="Bemutató · residential editorial"] {
        --admiral-intro-section-size: clamp(34px, 9.25vw, 44px);
        --admiral-intro-feature-size: clamp(23px, 5.7vw, 28px);
        --admiral-intro-subheading-size: clamp(19px, 4.8vw, 22px);
        --admiral-intro-copy-size: 14px;
        --admiral-intro-lead-size: 15px;
    }

    [data-framer-name="Bemutató · residential editorial"] :is([data-framer-name="location-title"], [data-framer-name="garden-title"], [data-framer-name="Műszaki adatok · H2"], [data-framer-name="Galéria · címsor"], [data-framer-name="closing-title"]) :is(h2, h2 span) {
        --framer-font-size: var(--admiral-intro-section-size) !important;
        font-size: var(--admiral-intro-section-size) !important;
        line-height: 1.08 !important;
        text-wrap: balance;
    }

    [data-framer-name="Bemutató · residential editorial"] :is([data-framer-name="Balatonfüred a magasból · kép"] [data-framer-name="Cím"], [data-framer-name="details-title"]) :is(h3, h3 span) {
        --framer-font-size: var(--admiral-intro-feature-size) !important;
        font-size: var(--admiral-intro-feature-size) !important;
        line-height: 1.17 !important;
    }

    [data-framer-name="Bemutató · residential editorial"] :is([data-framer-name="relax-title"], [data-framer-name="play-title"], [data-framer-name="fitness-title"], [data-framer-name="climate-title"], [data-framer-name="shading-title"], [data-framer-name="choice-title"]) :is(h3, h3 span),
    [data-framer-name="Bemutató · residential editorial"] [data-framer-name="Helyszín · strandbejárat és sétány"] h4 {
        --framer-font-size: var(--admiral-intro-subheading-size) !important;
        font-size: var(--admiral-intro-subheading-size) !important;
        line-height: 1.25 !important;
    }

    [data-framer-name="Bemutató · residential editorial"] :is([data-framer-name="opening-lead"], [data-framer-name="location-intro"], [data-framer-name="garden-lead"], [data-framer-name="closing-lead"]) :is(p, p span) {
        --framer-font-size: var(--admiral-intro-lead-size) !important;
        font-size: var(--admiral-intro-lead-size) !important;
        line-height: 1.55 !important;
    }

    [data-framer-name="Bemutató · residential editorial"] :is([data-framer-name="relax-body"], [data-framer-name="play-body"], [data-framer-name="fitness-body"], [data-framer-name="climate-body"], [data-framer-name="shading-body"], [data-framer-name="choice-body"], [data-framer-name="details-intro"], [data-framer-name="detail-answer-text"], [data-framer-name="Balatonfüred a magasból · kép"] [data-framer-name="Leírás"]) :is(p, p span),
    [data-framer-name="Bemutató · residential editorial"] [data-framer-name="Kert · animált ültetési adatok"] .ap-greens p {
        --framer-font-size: var(--admiral-intro-copy-size) !important;
        font-size: var(--admiral-intro-copy-size) !important;
        line-height: 1.55 !important;
    }

    [data-framer-name="Bemutató · residential editorial"] :is([data-framer-name="location-eyebrow"], [data-framer-name="garden-eyebrow"], [data-framer-name="comfort-eyebrow"], [data-framer-name="details-eyebrow"], [data-framer-name="closing-eyebrow"]) :is(p, p span) {
        --framer-font-size: 11px !important;
        font-size: 11px !important;
        line-height: 1.35 !important;
        letter-spacing: .1em !important;
    }

    [data-framer-name="Bemutató · residential editorial"] [data-framer-name="details-accordion"] [data-framer-name="detail-question"] {
        min-height: 48px;
        gap: 12px !important;
        padding-block: 14px !important;
    }

    [data-framer-name="Bemutató · residential editorial"] [data-framer-name="details-accordion"] [data-framer-name="detail-question-text"] :is(h3, h3 span) {
        --framer-font-size: 15px !important;
        font-size: 15px !important;
        line-height: 1.4 !important;
    }
}

@media (max-width: 809px) {
    [data-framer-name="Bemutató · residential editorial"] [data-framer-name="details-layout"] > [data-framer-name="details-heading"] {
        /* Framer's desktop fill basis collapses this item in its Phone column. */
        flex: none !important;
        align-self: stretch !important;
        height: auto !important;
        min-height: 0 !important;
        justify-content: flex-start !important;
        gap: 9px !important;
    }
}
</style>`

const attributes = { name, code, placement: "headEnd", loadMode: "once", pageIds: [introduction.id] }
const snippet = api.tree.getNodesOfTypes("CustomCodeNode").find(node => node.name === name)
if (snippet) {
    api.tree.patch(snippet.id, attributes)
} else {
    api.tree.insert("CustomCodeNode", name, { parent: api.tree.root.id, ...attributes })
}

console.log(`Updated ${name} on ${introduction.path}`)
