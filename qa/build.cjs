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

const modules = files.map(fileName => {
    const source = fs.readFileSync(path.join(sourceDir, fileName), 'utf8')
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
const props = require('./props.json')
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
        ReactDOM.flushSync(() => app.render(React.createElement(Hero, ${JSON.stringify({...props, style:{width:'100%',height:'100%'}})})));
    }
    return host.querySelector('[data-admiral-homepage]');
};
window.unmountTour = () => {
    if (!app) return;
    app.unmount();
    app = undefined;
};
`

fs.mkdirSync(pageDir, {recursive: true})
fs.writeFileSync(path.join(output, 'tour.js'), render)
for (const pkg of ['react', 'react-dom']) {
    fs.copyFileSync(path.join(deps, pkg, 'umd', `${pkg}.production.min.js`), path.join(output, `${pkg}.js`))
}
fs.copyFileSync(path.join(repo, 'assets/orbit-compat-v06/stills/seq01-start.webp'), path.join(output, 'opening.webp'))
fs.writeFileSync(path.join(pageDir, 'index.html'), `<!doctype html>
<html lang="hu">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Admiral Park tour review</title>
    ${startup}
    <style>
        * { box-sizing: border-box }
        html,body { width: 100%; margin: 0 }
        #tour { width: 100%; height: 100vh; height: 100dvh; background: #101820 }
        #opening-poster { width: 100%; height: 100% }
        #opening-poster img { display: block; width: 100%; height: 100%; object-fit: cover }
        #article { min-height: 2500px; padding: 4rem; background: #eef2f5; color: #101820 }
    </style>
    <script src="/react.js" defer></script>
    <script src="/react-dom.js" defer></script>
    <script src="/tour.js" defer></script>
</head>
<body>
    <main id="tour">
        <div id="opening-poster" data-admiral-homepage data-homepage-stage="opening">
            <img alt="Admiral Park, Balatonfüred" src="/opening.webp" fetchpriority="high">
        </div>
    </main>
    <article id="article"><h1>Helyszín</h1></article>
</body>
</html>
`)
console.log(`${output} (${route}/)`)
