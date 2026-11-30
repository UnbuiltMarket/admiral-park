// Run from the review commit root after npm ci. Serve the output directory on localhost.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const repo = process.cwd()
const deps = process.env.TOUR_NODE_MODULES || path.join(repo, 'node_modules')
const ts = require(path.join(deps, 'typescript'))
const sourceDir = path.join(repo, 'src/framer/homepage-draft-3')
const output = path.resolve(process.argv[2] || path.join(process.env.RUNNER_TEMP || repo, 'tour-fixture'))
const route = '/homepage-draft-3'
const pageDir = path.join(output, route.slice(1))
const files = ['AdmiralPalette.tsx', 'AdmiralScrollCue.tsx', 'AdmiralApartmentDetailCard.tsx', 'HERO_video_no_fullscreen.tsx']
const standardMedia = {
    HOMEPAGE_HERO_VIDEO: 'seq-01/flight.mp4',
    HOMEPAGE_HERO_VIDEO_START: 'seq-01/start.avif',
    HOMEPAGE_HERO_VIDEO_END: 'seq-01/end.avif',
    HOMEPAGE_HERO_INFOGRAPHIC: 'seq-01/end-infographic.png',
    HOMEPAGE_CONNECTION_VIDEO: 'seq-02/flight.mp4',
    HOMEPAGE_CONNECTION_END: 'seq-03/end.avif',
    HOMEPAGE_ORBIT_APPROACH_VIDEO: 'seq-03/flight.mp4',
}

// Capture the managed head snippet exactly as Framer receives it.
let startup
vm.runInNewContext(fs.readFileSync(path.join(sourceDir, 'tour-startup.framer.js'), 'utf8'), {
    api: {tree: {
        root: {id: 'fixture'},
        get: () => ({id: 'fixture-review', path: route}),
        getNodesOfTypes: () => [],
        insert: (_type, _id, fields) => { startup = fields.code },
    }},
})
if (!startup?.startsWith('<script>')) throw new Error('Missing the review route’s tour startup script')

// The release copies this managed code to the guest route and renames its markers.
const framing = fs.readFileSync(path.join(sourceDir, 'working-story-framing.framer.js'), 'utf8')
const portraitTemplate = framing.match(/const code = `(<style[\s\S]+?<\/script>)`/)
if (!portraitTemplate) throw new Error('Missing the portrait story framing')
const portraitCode = portraitTemplate[1]
    .replace('${workingPath}', route)
    .replaceAll('data-admiral-working-story', 'data-admiral-guest-story')
    .replaceAll('admiral-working-story-framing', 'admiral-guest-story-framing')
    .replaceAll('admiralpark:working-story-framing', 'admiralpark:guest-story-framing')
    .replaceAll('admiral-working-intro', 'admiral-guest-intro')
    .replaceAll('admiral-phone-site-map-in', 'admiral-guest-phone-site-map-in')

const modules = files.map(fileName => {
    const candidate = fileName === 'HERO_video_no_fullscreen.tsx' && process.env.IOS_HERO_CANDIDATE
    let source = fs.readFileSync(candidate || path.join(sourceDir, fileName), 'utf8')
    if (fileName === 'HERO_video_no_fullscreen.tsx') {
        for (const [name, file] of Object.entries(standardMedia)) {
            source = source.replace(new RegExp('const ' + name + ' = "[^"]+"'), 'const ' + name + ' = "/assets/videos/homepage/' + file + '"')
        }
    }
    source = source.replace(/https:\/\/raw\.githubusercontent\.com\/UnbuiltMarket\/admiral-park\/[^/]+\/(assets|data)(?=[/"])/g, '/$1')
        .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/UnbuiltMarket\/admiral-park@[^/]+\/(assets|data)(?=[/"])/g, '/$1')
    const {outputText, diagnostics} = ts.transpileModule(source, {
        fileName,
        reportDiagnostics: true,
        compilerOptions: {target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS},
    })
    if (diagnostics.length) {
        throw new Error(diagnostics.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')).join('\n'))
    }
    return [fileName, outputText]
})
const props = {
    ...require('./props.json'),
    portraitStoryOverlays: true,
    portraitApproachVideo: '/assets/videos/homepage/seq-03/portrait/seq3-v2.mp4',
    phoneSequenceCopy: {
        gardenTitle: 'Találja meg az Önnek leginkább megfelelő otthont.',
        gardenBody: 'Fedezze fel az Admiral Park lakásait interaktív lakáskeresőnk segítségével.',
    },
}
const render = `const modules = {
    react: React,
    framer: {useIsStaticRenderer: () => false, addPropertyControls() {}, ControlType: new Proxy({}, {get: (_, key) => key})},
};
for (const [name, source] of ${JSON.stringify(modules)}) {
    const entry = {exports: {}};
    new Function('module', 'exports', 'require', source)(entry, entry.exports, id => {
        if (!(id in modules)) throw new Error('Missing fixture module: ' + id);
        return modules[id];
    });
    modules['./' + name] = entry.exports;
}
const host = document.querySelector('#tour');
let app;
window.mountTour = () => {
    if (!app) {
        app = ReactDOM.createRoot(host);
        const Hero = modules['./HERO_video_no_fullscreen.tsx'].default;
        ReactDOM.flushSync(() => app.render(React.createElement(Hero, ${JSON.stringify({...props, maskPicking:false, apartmentLighting:false, style:{width:'100%',height:'100%'}})})));
    }
    return host.querySelector('[data-admiral-homepage]');
};
window.unmountTour = () => {
    if (!app) return;
    app.unmount();
    app = undefined;
};
window.mountTour();
`

fs.mkdirSync(pageDir, {recursive: true})
for (const directory of ['assets', 'data']) {
    fs.cpSync(path.join(repo, directory), path.join(output, directory), {recursive: true})
}
fs.writeFileSync(path.join(output, 'tour.js'), render)
fs.copyFileSync(path.join(__dirname, 'native-telemetry.js'), path.join(output, 'native-telemetry.js'))
for (const pkg of ['react', 'react-dom']) {
    fs.copyFileSync(path.join(deps, pkg, 'umd', `${pkg}.production.min.js`), path.join(output, `${pkg}.js`))
}
fs.copyFileSync(path.join(repo, 'assets/orbit-compat-v06/stills/seq01-start.webp'), path.join(output, 'opening.webp'))
fs.writeFileSync(path.join(pageDir, 'index.html'), `<!doctype html>
<html lang="hu">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <title>Admiral Park tour review</title>
    ${startup}
    ${portraitCode}
    <style>
        * { box-sizing: border-box }
        html,body { width: 100%; margin: 0 }
        #tour { width: 100%; height: 100vh; height: 100dvh; background: #101820 }
        #opening-poster { width: 100%; height: 100% }
        #opening-poster img { display: block; width: 100%; height: 100%; object-fit: cover }
        #article { min-height: 2500px; padding: 4rem; background: #eef2f5; color: #101820 }
        .fixture-header { position:fixed; top:calc(env(safe-area-inset-top, 0px) + 8px); left:12px; right:12px; z-index:100; height:44px; border-radius:44px; background:#cddce5d9; color:#244a60; display:grid; place-items:center; pointer-events:none; font:600 14px system-ui }
    </style>
    <script src="/react.js" defer></script>
    <script src="/react-dom.js" defer></script>
    <script src="/tour.js" defer></script>
    <script src="/native-telemetry.js" defer></script>
</head>
<body>
    <main id="tour">
        <div id="opening-poster" data-admiral-homepage data-homepage-stage="opening">
            <img alt="Admiral Park, Balatonfüred" src="/opening.webp" fetchpriority="high">
        </div>
    </main>
    <nav class="fixture-header" aria-label="Fixture header">Admiral Park</nav>
    <article id="article"><h1>A környék fejlesztése</h1></article>
</body>
</html>
`)
console.log(`${output} (${route}/)`)
