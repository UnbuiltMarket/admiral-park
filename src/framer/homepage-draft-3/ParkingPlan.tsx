// @ts-ignore -- Framer resolves project-local code files by name.
import { mountOutdoorParking } from "./OutdoorParkingPlan.tsx"

type Zone = "A" | "B" | "C"
type View = "overview" | Zone
type Status = "available" | "under_negotiation" | "sold"
type SizeCategory = "Standard" | "Plus" | "Extra"
type Inventory = {
    areaM2: number | null
    widthM: number | null
    sizeCategory: SizeCategory | null
    availability: Status | null
}
type Options = { inventoryUrl: string; backgroundUrl: string; contactUrl: string; onBack: () => void; signal: AbortSignal }
type Box = readonly [number, number, number, number]
const views: Record<View, Box> = {
    overview: [549, 556, 3581, 1524],
    A: [550, 560, 524, 1343],
    B: [1018, 555, 2275, 523],
    C: [3233, 556, 897, 1524],
}
// Inset bay extents from the aligned basement plan, in official space-number order.
const bays: ReadonlyArray<readonly [Zone, number, number, number, number]> = [
    ["A", 586.6, 1099, 725.8, 1166.5], // P.P.01
    ["A", 586.6, 1022.5, 725.8, 1090], // P.P.02
    ["A", 586.6, 934.6, 725.8, 1013.5], // P.P.03
    ["A", 586.6, 858, 725.8, 925.6], // P.P.04
    ["A", 586.6, 781.5, 725.8, 849], // P.P.05
    ["A", 734.8, 593, 809.7, 732.1], // P.P.06
    ["A", 818.7, 593, 893.7, 732.1], // P.P.07
    ["A", 902.7, 593, 964.5, 732.1], // P.P.08
    ["A", 973.5, 593, 1039, 732.1], // P.P.09
    ["B", 1048, 593, 1116.2, 732.1], // P.P.10
    ["B", 1125.2, 593, 1192.1, 732.1], // P.P.11
    ["B", 1201.1, 593, 1269.6, 732.1], // P.P.12
    ["B", 1278.6, 593, 1345.1, 732.1], // P.P.13
    ["B", 1354.1, 593, 1421.7, 732.1], // P.P.14
    ["B", 1430.7, 593, 1498.2, 732.1], // P.P.15
    ["B", 1507.2, 593, 1573, 732.1], // P.P.16
    ["B", 1582, 593, 1651.2, 732.1], // P.P.17
    ["B", 1660.2, 593, 1727.8, 732.1], // P.P.18
    ["B", 1736.8, 593, 1804.3, 732.1], // P.P.19
    ["B", 1813.3, 593, 1889.3, 732.1], // P.P.20
    ["B", 2569.5, 593, 2643.4, 732.1], // P.P.21
    ["B", 2652.4, 593, 2718.1, 732.1], // P.P.22
    ["B", 2727.1, 593, 2796.4, 732.1], // P.P.23
    ["B", 2805.4, 593, 2873, 732.1], // P.P.24
    ["B", 2882, 593, 2949.5, 732.1], // P.P.25
    ["B", 2958.5, 593, 3026.1, 732.1], // P.P.26
    ["B", 3035.1, 593, 3102.6, 732.1], // P.P.27
    ["B", 3111.6, 593, 3178.1, 732.1], // P.P.28
    ["B", 3187.1, 593, 3255.7, 732.1], // P.P.29
    ["C", 3264.7, 593, 3334, 732.1], // P.P.30
    ["C", 3343, 593, 3408.8, 732.1], // P.P.31
    ["C", 3417.8, 593, 3481.4, 732.1], // P.P.32
    ["C", 3490.4, 593, 3554, 732.1], // P.P.33
    ["C", 3563, 593, 3637.3, 732.1], // P.P.34
    ["C", 3646.3, 593, 3720.6, 732.1], // P.P.35
    ["C", 3731, 912.6, 3870.1, 977.7], // P.P.36
    ["C", 3731, 986.7, 3870.1, 1051.7], // P.P.37
    ["C", 3731, 1115.3, 3870.1, 1187.8], // P.P.38
    ["C", 3731, 1196.8, 3870.1, 1264.2], // P.P.39
    ["C", 3731, 1273.2, 3870.1, 1340.7], // P.P.40
    ["C", 3421.3, 1766.6, 3560.4, 1832], // P.P.41
    ["C", 3421.3, 1696.4, 3560.4, 1757.6], // P.P.42
    ["C", 3421.3, 1628.4, 3560.4, 1687.4], // P.P.43
    ["C", 3421.3, 1558.2, 3560.4, 1619.4], // P.P.44
    ["C", 3421.3, 1481.7, 3560.4, 1549.2], // P.P.45
    ["C", 3421.3, 1405.1, 3560.4, 1472.7], // P.P.46
    ["C", 3421.3, 1335, 3560.4, 1396.1], // P.P.47
    ["C", 3421.3, 1266.9, 3560.4, 1326], // P.P.48
    ["C", 3421.3, 1196.8, 3560.4, 1257.9], // P.P.49
    ["C", 3421.3, 1115.3, 3560.4, 1187.8], // P.P.50
    ["C", 3421.3, 986.7, 3560.4, 1051.7], // P.P.51
    ["C", 3421.3, 912.6, 3560.4, 977.7], // P.P.52
    ["C", 3340.5, 902.7, 3405.2, 1041.8], // P.P.53
    ["C", 3264.7, 902.7, 3331.5, 1041.8], // P.P.54
    ["B", 3187.1, 902.7, 3255.7, 1041.8], // P.P.55
    ["B", 3111.6, 902.7, 3178.1, 1041.8], // P.P.56
    ["B", 3035.1, 902.7, 3102.6, 1041.8], // P.P.57
    ["B", 2958.5, 902.7, 3026.1, 1041.8], // P.P.58
    ["B", 2883.8, 902.7, 2949.5, 1041.8], // P.P.59
    ["B", 2805.4, 902.7, 2874.8, 1041.8], // P.P.60
    ["B", 2727.1, 902.7, 2796.4, 1041.8], // P.P.61
    ["B", 2652.4, 902.7, 2718.1, 1041.8], // P.P.62
    ["B", 2517.8, 902.7, 2643.4, 1041.8], // P.P.63
    ["B", 2447.6, 902.7, 2508.8, 1041.8], // P.P.64
    ["B", 2379.6, 902.7, 2438.6, 1041.8], // P.P.65
    ["B", 2309.4, 902.7, 2370.6, 1041.8], // P.P.66
    ["B", 2232.9, 902.7, 2300.4, 1041.8], // P.P.67
    ["B", 2156.3, 902.7, 2223.9, 1041.8], // P.P.68
    ["B", 2086.2, 902.7, 2147.3, 1041.8], // P.P.69
    ["B", 2018.1, 902.7, 2077.2, 1041.8], // P.P.70
    ["B", 1948, 902.7, 2009.1, 1041.8], // P.P.71
    ["B", 1813.3, 902.7, 1939, 1041.8], // P.P.72
    ["B", 1738.6, 902.7, 1804.3, 1041.8], // P.P.73
    ["B", 1660.2, 902.7, 1729.6, 1041.8], // P.P.74
    ["B", 1582, 902.7, 1651.2, 1041.8], // P.P.75
    ["B", 1507.2, 902.7, 1573, 1041.8], // P.P.76
    ["B", 1430.7, 902.7, 1498.2, 1041.8], // P.P.77
    ["B", 1354.1, 902.7, 1421.7, 1041.8], // P.P.78
    ["B", 1278.6, 902.7, 1345.1, 1041.8], // P.P.79
    ["B", 1201, 902.7, 1269.6, 1041.8], // P.P.80
    ["B", 1125, 902.7, 1192, 1041.8], // P.P.81
    ["B", 1051.5, 902.7, 1116, 1041.8], // P.P.82
    ["A", 896.3, 934.6, 1035.4, 1013.5], // P.P.83
    ["A", 896.3, 1022.5, 1035.4, 1083.6], // P.P.84
    ["A", 896.3, 1092.6, 1035.4, 1151.6], // P.P.85
    ["A", 896.3, 1160.6, 1035.4, 1221.8], // P.P.86
    ["A", 896.3, 1230.8, 1035.4, 1298.3], // P.P.87
    ["A", 896.3, 1307.3, 1035.4, 1374.9], // P.P.88
    ["A", 896.3, 1383.9, 1035.4, 1445], // P.P.89
    ["A", 896.3, 1454, 1035.4, 1513.1], // P.P.90
    ["A", 896.3, 1522.1, 1035.4, 1583.2], // P.P.91
    ["A", 896.3, 1592.2, 1035.4, 1657.6], // P.P.92
]

const parkingStyles = `
[data-parking-plan] { --ink:#15394a; --blue:#19577e; --rule:#cfdbde; --dim:#4d6875; --unknown:#7a8991; --available:#328055; --sold:#af4543; --negotiating:#c29827; display:block; min-width:0; color:var(--ink); background:transparent; font:500 15px/1.45 Montserrat,Arial,sans-serif; text-align:left; color-scheme:light; }
[data-parking-plan] *, [data-parking-plan] *::before, [data-parking-plan] *::after { box-sizing:border-box; }
[data-parking-plan] [hidden] {display:none!important}
[data-parking-plan] .pp-head, [data-parking-plan] .pp-controls, [data-parking-plan] .pp-row { display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap }
[data-parking-plan] .pp-head {margin:0 0 18px}
[data-parking-plan] h2 {font:600 clamp(24px,3vw,36px)/1.14 Montserrat,Arial,sans-serif;letter-spacing:-.04em;margin:0;color:var(--ink)}
[data-parking-plan] h2:focus {outline:none}
[data-parking-plan] button, [data-parking-plan] select, [data-parking-plan] a.pp-contact {font:600 14px/1.3 Montserrat,Arial,sans-serif;cursor:pointer;color:var(--ink);}
[data-parking-plan] button, [data-parking-plan] select {border:1px solid var(--rule);border-radius:8px;background:#fff;padding:8px 13px;min-height:42px}
[data-parking-plan] button:hover, [data-parking-plan] select:hover {border-color:var(--blue)}
[data-parking-plan] :is(button,input,select,a):focus-visible {outline:3px solid #1674aa;outline-offset:2px}
[data-parking-plan] [data-parking-back] {background:transparent}
[data-parking-plan] .pp-levels {display:inline-flex;max-width:100%;margin:0 0 14px;padding:3px;gap:3px;border:1px solid var(--rule);border-radius:11px;background:#eef4f6}
[data-parking-plan] .pp-levels button {background:transparent;border-color:transparent;min-height:40px}
[data-parking-plan] .pp-levels button[aria-pressed=true], [data-parking-plan] .pp-zoom button[aria-pressed=true] {background:var(--blue);color:white;border-color:var(--blue)}
[data-parking-plan] .pp-filters {display:flex;align-items:end;gap:12px 25px;flex-wrap:wrap;padding:13px 17px 15px;border:1px solid #cbd9df;border-radius:12px;background:#eef4f6;margin-bottom:14px}
[data-parking-plan] .pp-filters fieldset {border:0;padding:0;margin:0;min-width:0}
[data-parking-plan] .pp-filters legend {font:600 12px/1.35 Montserrat,Arial,sans-serif;color:var(--dim);margin:0 0 6px;padding:0}
[data-parking-plan] .pp-category-options, [data-parking-plan] .pp-range-inputs {display:flex;align-items:center;gap:5px}
[data-parking-plan] .pp-category-options button {border-radius:20px;min-height:36px;padding:6px 13px}
[data-parking-plan] .pp-category-options button[aria-pressed=true] {background:#d6e8f2;border-color:#487d99;color:#123e5b}
[data-parking-plan] .pp-range-inputs label {display:flex;align-items:center;gap:5px;color:var(--dim);font-size:12px;background:#fff;border:1px solid var(--rule);border-radius:7px;padding:0 8px;cursor:text}
[data-parking-plan] .pp-range-inputs label:focus-within {outline:2px solid #1674aa;outline-offset:1px}
[data-parking-plan] .pp-range-inputs input {width:6ch;min-height:34px;border:0;padding:0;margin:0;background:#fff;color:var(--ink);font:600 16px/1.3 Montserrat,Arial,sans-serif;outline:none}
[data-parking-plan] .pp-range-inputs input[aria-invalid=true] {color:#963a36}
[data-parking-plan] .pp-dash {color:var(--dim)}
[data-parking-plan] .pp-reset {padding:8px 0;min-height:36px;background:transparent;border:0;color:var(--blue);text-decoration:underline;text-underline-offset:3px}
[data-parking-plan] .pp-reset:disabled {color:#657c86;text-decoration:none;cursor:default}
[data-parking-plan] .pp-invalid {margin:0;color:#912f2c;font-size:13px;flex-basis:100%}
[data-parking-plan] .pp-controls {justify-content:flex-start;gap:8px 18px;margin-bottom:10px}
[data-parking-plan] .pp-count {margin-inline-start:auto;white-space:nowrap;font-size:13px;font-weight:600;color:var(--dim);font-variant-numeric:tabular-nums}
[data-parking-plan] .pp-zones {display:inline-flex;flex-wrap:wrap;gap:5px}
[data-parking-plan] .pp-zones button[aria-pressed=true] {background:var(--blue);color:#fff;border-color:var(--blue)}
[data-parking-plan] .pp-picker {display:inline-flex;gap:8px;align-items:center;font-size:13px;font-weight:600}
[data-parking-plan] .pp-picker small {display:block;color:var(--dim);font:500 11px/1.3 Montserrat,Arial,sans-serif}
[data-parking-plan] .pp-picker select {min-width:122px;color:#15394a;background-color:#fff}
[data-parking-plan] .pp-picker option {color:#15394a;background-color:#fff}
[data-parking-plan] .pp-body {display:grid;grid-template-columns:minmax(0,1fr) minmax(205px,245px);gap:14px;align-items:start}
[data-parking-plan] .pp-viewport {position:relative;min-width:0;border:1px solid var(--rule);border-radius:12px;background:#f7f9f8;overflow:hidden}
[data-parking-plan] .pp-scroller {overflow:auto;width:100%;height:clamp(335px,51vh,580px);height:clamp(335px,51svh,580px);direction:ltr;touch-action:pan-x pan-y pinch-zoom;-webkit-overflow-scrolling:touch;scrollbar-color:#91a5aa #eff4f4}
[data-parking-plan] .pp-sheet {display:grid;justify-items:center;align-items:center;min-height:100%;width:max-content;min-width:100%}
[data-parking-plan] svg.pp-map {display:block;min-width:0;max-width:none;overflow:hidden;color:var(--ink)}
[data-parking-plan] .pp-bay {cursor:pointer;outline:none}
[data-parking-plan] .pp-bay rect {stroke:var(--bay-color);stroke-width:1;fill:var(--bay-color);fill-opacity:.27;vector-effect:non-scaling-stroke;}
[data-parking-plan] .pp-bay[aria-pressed=true] rect, [data-parking-plan] .pp-bay[data-pointed] rect, [data-parking-plan] .pp-bay:focus-visible rect {stroke:#075888;stroke-width:2.5;fill:#80c4e5;fill-opacity:.75}
[data-parking-plan] .pp-bay text {font:700 29px Montserrat,Arial,sans-serif;fill:#123749;text-anchor:middle;dominant-baseline:central;paint-order:stroke;stroke:#fff;stroke-width:2.2px;stroke-linejoin:round;pointer-events:none}
[data-parking-plan] .pp-bay[data-parking-match=false] {opacity:.20;pointer-events:none;cursor:default}
[data-parking-plan] .pp-outdoor-space polygon {stroke:#2e6575;stroke-width:1.3;fill:#5993a3;fill-opacity:.46;vector-effect:non-scaling-stroke}
[data-parking-plan] .pp-outdoor-space:is([aria-pressed=true],[data-pointed],:focus-visible) polygon {stroke:#075888;stroke-width:2.5;fill:#80c4e5;fill-opacity:.85}
[data-parking-plan] .pp-zoom {display:flex;flex-wrap:wrap;gap:5px}
[data-parking-plan] .pp-outdoor .pp-controls {margin-block:0 12px}
[data-parking-plan] .pp-outdoor .pp-load {border-radius:8px}
[data-parking-plan] .pp-outdoor .pp-values dd {white-space:nowrap}
[data-parking-plan] .pp-outdoor .pp-contact {margin-top:14px}
[data-parking-plan] .pp-event {display:flex;align-items:center;justify-content:space-between;gap:8px;background:#eef4f7;color:var(--ink);padding:8px 12px;font-size:13px}
[data-parking-plan] .pp-event button {min-height:32px;padding:4px 9px}
[data-parking-plan] .pp-img-event {position:absolute;inset:8px auto auto 8px;z-index:1;max-width:calc(100% - 16px);border:1px solid var(--rule);border-radius:8px;pointer-events:none}
[data-parking-plan] .pp-img-event button {pointer-events:auto}
[data-parking-plan] .pp-details {background:#f1f6f8;border:1px solid var(--rule);border-top:3px solid #265d7a;border-radius:12px;padding:18px;min-width:0}
[data-parking-plan] .pp-sector {display:block;margin:0 0 5px;color:var(--dim);font-size:13px;font-weight:600}
[data-parking-plan] .pp-details h3 {font:600 clamp(20px,2.1vw,27px)/1.2 Montserrat,Arial,sans-serif;letter-spacing:-.02em;color:var(--ink);margin:0}
[data-parking-plan] .pp-details p {margin:10px 0 0;font:500 14px/1.5 Montserrat,Arial,sans-serif;color:var(--dim)}
[data-parking-plan] .pp-status {display:inline-flex;align-items:center;gap:7px;margin:9px 0 4px;font-size:13px;font-weight:600}
[data-parking-plan] .pp-status::before, [data-parking-plan] .pp-key i {content:"";display:inline-block;width:10px;height:10px;flex:none;border-radius:50%;background:var(--bay-color)}
[data-parking-plan] .pp-values {margin:11px 0 14px}
[data-parking-plan] .pp-values div {display:flex;align-items:baseline;justify-content:space-between;gap:8px;border-top:1px solid var(--rule);padding:9px 0}
[data-parking-plan] .pp-values dt {color:var(--dim);font-size:13px}
[data-parking-plan] .pp-values dd {margin:0;text-align:right;font-size:15px;font-weight:600}
[data-parking-plan] a.pp-contact {display:inline-flex;justify-content:center;align-items:center;min-height:42px;width:100%;background:var(--blue);border-radius:8px;color:#fff;text-decoration:none;padding:8px 14px}
[data-parking-plan] .pp-key {display:flex;flex-wrap:wrap;gap:6px 15px;margin-top:10px;font-size:12px;color:var(--dim)}
[data-parking-plan] .pp-key span {display:inline-flex;align-items:center;gap:6px}
[data-parking-plan] .pp-pan {font-size:12px;color:var(--dim);margin:7px 0 0}
@media (max-width:860px) {
  [data-parking-plan] .pp-body {grid-template-columns:minmax(0,1fr)}
  [data-parking-plan] .pp-scroller {height:clamp(190px,42vw,360px)}
  [data-parking-plan][data-view]:not([data-view=overview]) .pp-scroller {height:clamp(240px,40vh,425px);height:clamp(240px,40svh,425px)}
  [data-parking-plan] .pp-details {padding:14px 16px}
  [data-parking-plan] .pp-values {display:flex;gap:7px 20px;flex-wrap:wrap;margin:8px 0 12px}
  [data-parking-plan] .pp-values div {display:grid;align-content:start;padding:5px 0;gap:3px}
  [data-parking-plan] .pp-values dd {text-align:left}
  [data-parking-plan] .pp-contact {max-width:300px}
}
@media (max-width:550px) {
  [data-parking-plan] .pp-head {margin-bottom:10px;gap:8px}
  [data-parking-plan] .pp-head button {font-size:12px;min-height:40px;padding:7px 9px}
  [data-parking-plan] .pp-controls {gap:8px 14px}
  [data-parking-plan] .pp-filters {padding:10px;gap:9px 14px;margin-bottom:10px}
  [data-parking-plan] .pp-filters legend {margin-bottom:4px}
  [data-parking-plan] .pp-filters .pp-category-options button {padding:6px 10px;min-height:39px;font-size:13px}
  [data-parking-plan] .pp-range-inputs {gap:4px}
  [data-parking-plan] .pp-range-inputs input {width:6ch;min-height:40px}
  [data-parking-plan] .pp-reset, [data-parking-plan] .pp-count {font-size:12px}
  [data-parking-plan] .pp-reset {min-height:39px}
  [data-parking-plan] .pp-zones button {min-height:42px;padding:7px 11px;font-size:13px}
  [data-parking-plan] .pp-details h3 {font-size:21px}
}
`

const statusText = { available: "Elérhető", under_negotiation: "Tárgyalás alatt", sold: "Elkelt", unknown: "Nincs megadva" } as const
const statusColor = { available: "var(--available)", under_negotiation: "var(--negotiating)", sold: "var(--sold)", unknown: "var(--unknown)" } as const
const unknownRecord: Inventory = { areaM2: null, widthM: null, sizeCategory: null, availability: null }
const huArea = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 2 })
const huWidth = new Intl.NumberFormat("hu-HU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const svgNs = "http://www.w3.org/2000/svg"
const mapSpaces = bays.map(([zone, left, top, right, bottom], i) => ({
    id: "P.P." + String(i + 1).padStart(2, "0"), zone, left, top, right, bottom,
    x: (left + right) / 2, y: (top + bottom) / 2,
}))
const ids = new Map(mapSpaces.map((space, index) => [space.id, index]))

function parseInventory(data: unknown): Map<string, Inventory> {
    if (!Array.isArray(data)) throw new Error("Unrecognized parking inventory")
    const records = new Map<string, Inventory>()
    const validNumber = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null
    for (const row of data) {
        if (typeof row?.id !== "string" || !ids.has(row.id)) continue
        if (records.has(row.id)) throw new Error("Duplicate parking space")
        const s = row.availability
        records.set(row.id, {
            availability: s === "available" || s === "under_negotiation" || s === "sold" ? s : null,
            areaM2: validNumber(row.areaM2), widthM: validNumber(row.widthM),
            sizeCategory: row.sizeCategory === "Standard" || row.sizeCategory === "Plus" || row.sizeCategory === "Extra" ? row.sizeCategory : null,
        })
    }
    if (records.size === 0) throw new Error("Empty parking inventory")
    return records
}

export function mountParkingPlan(panel: HTMLElement, options: Options): void {
    const { signal } = options
    if (signal.aborted || panel.querySelector("[data-parking-plan]")) return
    const doc = panel.ownerDocument
    const win = doc.defaultView || window
    const root = doc.createElement("section")
    root.dataset.parkingPlan = ""
    root.setAttribute("aria-label", "Parkolóhelyek")
    root.innerHTML = `
      <header class="pp-head"><h2 tabindex="-1" data-parking-heading>Parkolók</h2><button type="button" data-parking-back>← Vissza a listához</button></header>
      <div class="pp-levels" role="group" aria-label="Parkolóalaprajz">
        <button type="button" data-parking-level="underground" aria-pressed="true">Mélygarázs</button>
        <button type="button" data-parking-level="outdoor" aria-pressed="false">Felszíni parkolók</button>
      </div>
      <section data-parking-panel="underground" aria-label="Mélygarázs">
      <div class="pp-filters" role="group" aria-label="Parkolóhelyek szűrése">
        <fieldset><legend>Kategória</legend><div class="pp-category-options"></div></fieldset>
        <fieldset class="pp-range"><legend>Terület (m²)</legend><div class="pp-range-inputs">
          <label><span>Min.</span><input aria-label="Minimális alapterület (m²)" data-parking-area-min inputmode="decimal" type="text" maxlength="10" autocomplete="off"></label>
          <span class="pp-dash" aria-hidden="true">–</span>
          <label><span>Max.</span><input aria-label="Maximális alapterület (m²)" data-parking-area-max inputmode="decimal" type="text" maxlength="10" autocomplete="off"></label>
        </div></fieldset><button type="button" class="pp-reset" data-parking-reset disabled>Szűrők törlése</button>
        <p class="pp-invalid" role="status" hidden></p>
      </div>
      <div class="pp-controls"><div role="group" aria-label="Épületrész" class="pp-zones"></div>
        <label class="pp-picker"><span>Beállószám <small>Összes épület</small></span><select data-parking-picker><option value="">Válasszon…</option></select></label>
        <span class="pp-count" data-parking-count aria-live="polite" aria-atomic="true"></span>
      </div>
      <div class="pp-body"><div style="min-width:0"><div class="pp-viewport">
          <div class="pp-event pp-img-event" role="status"><span>Alaprajz betöltése…</span><button type="button" hidden>Újrapróbálás</button></div>
          <div class="pp-scroller" data-parking-scroll tabindex="-1"><div class="pp-sheet"><svg class="pp-map" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Interaktív parkolóalaprajz"></svg></div></div>
        </div><p class="pp-pan" hidden>Az alaprajz görgetéssel mozgatható.</p>
        <div class="pp-key" aria-label="Jelmagyarázat"></div></div>
        <aside class="pp-details" data-parking-details>
          <span class="pp-sector" hidden></span><h3 data-parking-detail-id>Válasszon beállót</h3>
          <p class="pp-empty">Válasszon parkolóhelyet az alaprajzon vagy a számozott listában.</p>
          <div class="pp-record" hidden><div class="pp-status"></div>
            <dl class="pp-values">
              <div><dt>Kategória</dt><dd data-parking-size-category></dd></div>
              <div><dt>Alapterület</dt><dd data-parking-area></dd></div>
              <div><dt>Szélesség</dt><dd data-parking-width></dd></div>
            </dl>
            <a class="pp-contact">Érdeklődöm</a>
          </div>
        </aside>
      </div><div class="pp-event pp-data-event" role="status" hidden><span></span><button type="button">Újrapróbálás</button></div>
      </section><section class="pp-outdoor" data-parking-panel="outdoor" aria-label="Felszíni parkolók" hidden></section>`
    const style = doc.createElement("style")
    style.textContent = parkingStyles
    root.prepend(style)
    panel.appendChild(root)
    const find = <T extends Element,>(sel: string): T => root.querySelector<T>(sel)!
    const picker = find<HTMLSelectElement>("[data-parking-picker]")
    const scroll = find<HTMLDivElement>("[data-parking-scroll]")
    const map = find<SVGSVGElement>(".pp-map")
    const detailTitle = find<HTMLElement>("[data-parking-detail-id]")
    const status = find<HTMLElement>(".pp-status")
    const empty = find<HTMLElement>(".pp-empty")
    const record = find<HTMLElement>(".pp-record")
    const link = find<HTMLAnchorElement>(".pp-contact")
    link.href = options.contactUrl
    const panHint = find<HTMLParagraphElement>(".pp-pan")
    const imageEvent = find<HTMLElement>(".pp-img-event")
    const imageMessage = find<HTMLElement>(".pp-img-event span")
    const imageRetry = find<HTMLButtonElement>(".pp-img-event button")
    const dataEvent = find<HTMLElement>(".pp-data-event")
    const dataMessage = find<HTMLElement>(".pp-data-event span")
    const dataRetry = find<HTMLButtonElement>(".pp-data-event button")
    const area = find<HTMLElement>("[data-parking-area]")
    const category = find<HTMLElement>("[data-parking-size-category]")
    const widthField = find<HTMLElement>("[data-parking-width]")
    const sector = find<HTMLElement>(".pp-sector")
    const minimum = find<HTMLInputElement>("[data-parking-area-min]")
    const maximum = find<HTMLInputElement>("[data-parking-area-max]")
    const reset = find<HTMLButtonElement>("[data-parking-reset]")
    const invalidMessage = find<HTMLElement>(".pp-invalid")
    const count = find<HTMLElement>("[data-parking-count]")
    let chosenCategory: SizeCategory | "all" = "all"
    const categoryButtons = new Map<SizeCategory | "all", HTMLButtonElement>()
    const optionsByIndex: HTMLOptionElement[] = []
    let filtered = mapSpaces.map(() => true)
    let matchesInZone = mapSpaces.length
    let view: View = "overview"
    let selected: number | null = null
    let preview: number | null = null
    let keyboardIndex = 0
    let scale = 1
    let prevSize = ""
    let records = new Map<string, Inventory>()
    let loading = false
    const groups: SVGGElement[] = []
    const zoneButtons = new Map<View, HTMLButtonElement>()

    const el = <K extends keyof SVGElementTagNameMap,>(tag: K) => doc.createElementNS(svgNs, tag)
    const image = el("image")
    const [ox, oy, ow, oh] = views.overview
    for (const [k,v] of Object.entries({ x: ox, y: oy, width: ow, height: oh })) image.setAttribute(k, String(v))
    image.setAttribute("aria-hidden", "true")
    image.style.pointerEvents = "none"
    map.appendChild(image)

    function setTabStop(index: number) {
        groups[keyboardIndex]?.setAttribute("tabindex", "-1")
        keyboardIndex = index
        groups[index]?.setAttribute("tabindex", "0")
    }
    function details() {
        const index = preview ?? selected
        root.dataset.hasSelection = String(selected !== null)
        record.hidden = index === null
        sector.hidden = index === null
        empty.hidden = index !== null
        if (index === null) {
            detailTitle.textContent = matchesInZone === 0 ? "Nincs találat" : "Válasszon beállót"
            empty.textContent = matchesInZone === 0
                ? "Módosítsa a szűrőket, vagy válasszon másik épületet."
                : "Válasszon parkolóhelyet az alaprajzon vagy a számozott listában."
            return
        }
        const space = mapSpaces[index]
        detailTitle.textContent = space.id
        sector.textContent = space.zone + " épület"
        const row = records.get(space.id) || unknownRecord
        const key = row.availability ?? "unknown"
        status.textContent = statusText[key]
        status.style.setProperty("--bay-color", statusColor[key])
        renderValue(area, row.areaM2 === null ? null : huArea.format(row.areaM2) + " m²")
        renderValue(category, row.sizeCategory, "Nincs besorolva")
        renderValue(widthField, row.widthM === null ? null : huWidth.format(row.widthM) + " m")
        link.setAttribute("aria-label", "Érdeklődöm erről a beállóról: " + space.id)
    }
    function renderValue(field: HTMLElement, value: string | null, fallback = "—") {
        field.textContent = value ?? fallback
        if (value === null) field.setAttribute("aria-label", "Nincs adat")
        else field.removeAttribute("aria-label")
    }
    function point(index: number | null) {
        if (index !== null && !isEligible(index)) return
        if (preview === index) return
        if (preview !== null) groups[preview].removeAttribute("data-pointed")
        preview = index
        if (index !== null) groups[index].setAttribute("data-pointed", "")
        details()
    }
    function isInZone(i: number) {
        return view === "overview" || mapSpaces[i].zone === view
    }
    function isEligible(i: number) {
        return filtered[i] && isInZone(i)
    }
    // Both decimal separators are available regardless of browser/input locale.
    function areaBound(text: string): number | null {
        const value = text.trim().replace(",", ".")
        if (!value) return null
        return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
    }
    function refreshMatches() {
        const lo = areaBound(minimum.value), hi = areaBound(maximum.value)
        const reversed = lo !== null && hi !== null && lo > hi
        const invalid = Number.isNaN(lo) || Number.isNaN(hi) || reversed
        minimum.setAttribute("aria-invalid", String(Number.isNaN(lo) || reversed))
        maximum.setAttribute("aria-invalid", String(Number.isNaN(hi) || reversed))
        invalidMessage.hidden = !invalid
        invalidMessage.textContent = reversed ? "A minimum nem lehet nagyobb a maximumnál." : "Adjon meg érvényes, nem negatív számot."
        reset.disabled = chosenCategory === "all" && !minimum.value && !maximum.value
        filtered = mapSpaces.map(s => {
            const row = records.get(s.id) || unknownRecord
            if (invalid || (chosenCategory !== "all" && chosenCategory !== row.sizeCategory)) return false
            if (lo === null && hi === null) return true
            return row.areaM2 !== null && (lo === null || row.areaM2 >= lo) && (hi === null || row.areaM2 <= hi)
        })
        if (preview !== null && !isEligible(preview)) point(null)
        if (selected !== null && !isEligible(selected)) {
            groups[selected].setAttribute("aria-pressed", "false")
            selected = null
        }
        matchesInZone = 0
        for (const [i, group] of groups.entries()) {
            const inZone = isInZone(i)
            const eligible = inZone && filtered[i]
            group.style.display = inZone ? "" : "none"
            group.setAttribute("aria-hidden", String(!inZone))
            group.setAttribute("aria-disabled", String(!eligible))
            group.dataset.parkingMatch = String(filtered[i])
            if (eligible) matchesInZone++
        }
        // Native select menus ignore CSS visibility on option in some browsers.
        // Removing excluded options keeps the same results in iOS's native picker.
        const matchingOptions = optionsByIndex.filter((_, i) => filtered[i])
        const placeholder = picker.options[0]
        picker.replaceChildren(placeholder, ...matchingOptions)
        picker.value = selected === null ? "" : mapSpaces[selected].id
        picker.disabled = matchingOptions.length === 0
        const first = mapSpaces.findIndex((_, i) => isEligible(i))
        setTabStop(selected ?? (isEligible(keyboardIndex) ? keyboardIndex : first))
        count.dataset.count = String(matchesInZone)
        count.textContent = matchesInZone + " beálló"
        categoryButtons.forEach((button, key) => button.setAttribute("aria-pressed", String(chosenCategory === key)))
        details()
    }
    function drawInventory() {
        mapSpaces.forEach((s,i) => {
            const row = records.get(s.id) || unknownRecord
            const key = row.availability ?? "unknown"
            groups[i].setAttribute("data-parking-status", key)
            groups[i].style.setProperty("--bay-color", statusColor[key])
            groups[i].setAttribute("aria-label", [s.id, s.zone + " épület", row.sizeCategory, row.areaM2 === null ? null : huArea.format(row.areaM2) + " m²", statusText[key]].filter(Boolean).join(", "))
        })
        refreshMatches()
    }
    async function loadInventory() {
        if (loading || signal.aborted) return
        loading = true
        dataRetry.disabled = true
        try {
            const response = await win.fetch(options.inventoryUrl, { signal, cache: "no-cache", credentials: "omit" })
            if (!response.ok) throw new Error("Parking inventory unavailable")
            const next = parseInventory(await response.json())
            if (signal.aborted) return
            records = next
            drawInventory()
            dataEvent.hidden = records.size === mapSpaces.length
            dataMessage.textContent = "Néhány beálló értékesítési adata még hiányzik."
        } catch {
            if (!signal.aborted) {
                dataEvent.hidden = false
                dataMessage.textContent = "Az értékesítési adatok betöltése sikertelen."
            }
        } finally {
            loading = false
            dataRetry.disabled = false
        }
    }

    function layout(force = false) {
        const width = scroll.clientWidth, height = scroll.clientHeight
        if (!width || !height) return
        const key = view + "/" + width + "/" + height
        if (!force && key === prevSize) return
        prevSize = key
        const [, , w, h] = views[view]
        const fit = Math.min(width / w, height / h)
        const overviewScale = Math.min(width / ow, height / oh)
        scale = view === "overview" ? fit : Math.max(fit, .72, overviewScale * 1.65)
        map.style.width = Math.max(1, w * scale) + "px"
        map.style.height = Math.max(1, h * scale) + "px"
        panHint.hidden = view === "overview" || (w * scale <= width + 1 && h * scale <= height + 1)
    }
    function bringIntoView(index: number, center: boolean) {
        if (view === "overview") return
        const target = groups[index].getBoundingClientRect()
        const frame = scroll.getBoundingClientRect()
        if (center || target.left < frame.left || target.right > frame.right)
            scroll.scrollLeft += (target.left + target.right - frame.left - frame.right) / 2
        if (center || target.top < frame.top || target.bottom > frame.bottom)
            scroll.scrollTop += (target.top + target.bottom - frame.top - frame.bottom) / 2
    }
    function setView(next: View) {
        view = next
        root.dataset.view = view
        map.setAttribute("viewBox", views[view].join(" "))
        zoneButtons.forEach((button, zone) => button.setAttribute("aria-pressed", String(zone === view)))
        point(null)
        refreshMatches()
        layout(true)
        scroll.scrollLeft = 0
        scroll.scrollTop = 0
        if (selected !== null) bringIntoView(selected, true)
        details()
    }
    function select(index: number, focusZone = false) {
        if (!filtered[index] || (!focusZone && !isInZone(index))) return
        const space = mapSpaces[index]
        if (focusZone && view !== space.zone) setView(space.zone)
        if (selected !== null) groups[selected].setAttribute("aria-pressed", "false")
        point(null)
        selected = index
        setTabStop(index)
        groups[index].setAttribute("aria-pressed", "true")
        picker.value = space.id
        details()
        if (focusZone) bringIntoView(index, true)
    }
    function navigate(event: KeyboardEvent, index: number) {
        if (!isEligible(index)) return
        if (event.key === " " || event.key === "Enter") {
            event.preventDefault()
            select(index)
            return
        }
        const keys = ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"]
        if (!keys.includes(event.key)) return
        event.preventDefault()
        const visible = mapSpaces.map((s, i) => ({s,i})).filter(({i}) => isEligible(i))
        let next = index
        if (event.key === "Home" || event.key === "End") next = visible[event.key === "Home" ? 0 : visible.length - 1].i
        else {
            const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight"
            const sign = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1
            const here = mapSpaces[index]
            let best = Infinity
            for (const {s,i} of visible) {
                const axial = ((horizontal ? s.x - here.x : s.y - here.y) * sign)
                const across = Math.abs(horizontal ? s.y - here.y : s.x - here.x)
                if (axial <= 1 || across > axial * 1.6) continue
                const score = axial + 2.5 * across
                if (score < best) { best = score; next = i }
            }
        }
        if (next !== index) {
            setTabStop(next)
            groups[next].focus({ preventScroll: true })
            bringIntoView(next, false)
        }
    }
    for (const z of ["overview","A","B","C"] as const) {
        const button = doc.createElement("button")
        button.type = "button"
        button.dataset.parkingZone = z
        button.textContent = z === "overview" ? "Áttekintés" : z + " épület"
        button.addEventListener("click", () => setView(z), { signal })
        find(".pp-zones").appendChild(button)
        zoneButtons.set(z, button)
    }
    for (const key of ["all","Standard","Plus","Extra"] as const) {
        const button = doc.createElement("button")
        button.type = "button"
        button.dataset.parkingCategory = key
        button.textContent = key === "all" ? "Mind" : key
        button.addEventListener("click", () => { chosenCategory = key; refreshMatches() }, { signal })
        find(".pp-category-options").appendChild(button)
        categoryButtons.set(key, button)
    }
    minimum.addEventListener("input", refreshMatches, { signal })
    maximum.addEventListener("input", refreshMatches, { signal })
    reset.addEventListener("click", () => {
        chosenCategory = "all"
        minimum.value = maximum.value = ""
        refreshMatches()
        categoryButtons.get("all")?.focus({ preventScroll: true })
    }, { signal })
    for (const s of ["available","under_negotiation","sold","unknown"] as const) {
        const key = doc.createElement("span"), dot = doc.createElement("i")
        dot.style.setProperty("--bay-color", statusColor[s])
        key.append(dot, doc.createTextNode(statusText[s]))
        find(".pp-key").appendChild(key)
    }
    mapSpaces.forEach((s,i) => {
        const group = el("g"), rect = el("rect"), num = el("text")
        group.setAttribute("class","pp-bay")
        group.setAttribute("data-parking-space",s.id)
        group.setAttribute("role","button")
        group.setAttribute("aria-pressed","false")
        group.setAttribute("tabindex","-1")
        for (const [k,v] of Object.entries({x:s.left,y:s.top,width:s.right-s.left,height:s.bottom-s.top})) rect.setAttribute(k,String(v))
        num.setAttribute("x",String(s.x))
        num.setAttribute("y",String(s.y))
        num.setAttribute("aria-hidden","true")
        num.textContent = s.id.slice(-2)
        group.append(rect,num)
        map.appendChild(group)
        groups.push(group)
        const opt = doc.createElement("option")
        opt.value = s.id
        opt.textContent = s.id + " · " + s.zone
        optionsByIndex.push(opt)
        group.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") point(i) }, { signal })
        group.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && preview === i) point(null) }, { signal })
        group.addEventListener("focus", () => { if (isEligible(i)) { setTabStop(i); point(i) } }, { signal })
        group.addEventListener("blur", () => { if (preview === i) point(null) }, { signal })
        group.addEventListener("click", () => select(i), { signal })
        group.addEventListener("keydown", e => navigate(e, i), { signal })
    })
    picker.addEventListener("change", () => {
        const i = ids.get(picker.value)
        if (i !== undefined) select(i, true)
        else {
            if (selected !== null) groups[selected].setAttribute("aria-pressed","false")
            selected = null
            point(null)
            details()
        }
    }, { signal })
    find("[data-parking-back]").addEventListener("click", options.onBack, { signal })
    const levelButtons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-parking-level]"))
    const underground = find<HTMLElement>('[data-parking-panel="underground"]')
    const outdoor = find<HTMLElement>('[data-parking-panel="outdoor"]')
    for (const button of levelButtons) {
        button.addEventListener("click", () => {
            if (button.getAttribute("aria-pressed") === "true") return
            const showOutdoor = button.dataset.parkingLevel === "outdoor"
            for (const item of levelButtons) item.setAttribute("aria-pressed", String(item === button))
            underground.hidden = showOutdoor
            outdoor.hidden = !showOutdoor
            if (showOutdoor) {
                point(null)
                mountOutdoorParking(outdoor, options)
            } else layout(true)
        }, { signal })
    }
    dataRetry.addEventListener("click", () => { void loadInventory() }, { signal })
    image.addEventListener("load", () => { imageEvent.hidden = true }, { signal })
    image.addEventListener("error", () => {
        imageEvent.hidden = false
        imageMessage.textContent = "Az alaprajz betöltése sikertelen."
        imageRetry.hidden = false
    }, { signal })
    imageRetry.addEventListener("click", () => {
        imageRetry.hidden = true
        imageMessage.textContent = "Alaprajz betöltése…"
        const url = new URL(options.backgroundUrl, doc.baseURI)
        url.searchParams.set("parking_retry", String(Date.now()))
        image.setAttribute("href", url.href)
    }, { signal })
    setView("overview")
    drawInventory()
    image.setAttribute("href", options.backgroundUrl)
    void loadInventory()
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => layout()) : null
    observer?.observe(scroll)
    win.addEventListener("resize", () => layout(), { signal })
    signal.addEventListener("abort", () => { observer?.disconnect(); root.remove() }, { once:true })
}
