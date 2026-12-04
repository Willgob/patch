// Bundles src/preload.js and every plugins/<Name>/index.js into dist/preload.js.
// With --watch it also starts the app and rebuilds whenever you save.
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const PLUGINS_DIR = path.join(ROOT, 'plugins')
const DIST = path.join(ROOT, 'dist')

async function build() {
  // 1. Write dist/plugins.js: one require() per plugin folder
  const ids = fs
    .readdirSync(PLUGINS_DIR)
    .filter((id) => fs.existsSync(path.join(PLUGINS_DIR, id, 'index.js')))
  const lines = ids.map((id) => `  ${JSON.stringify(id)}: require('../plugins/${id}/index.js'),`)
  fs.mkdirSync(DIST, { recursive: true })
  fs.writeFileSync(path.join(DIST, 'plugins.js'), `module.exports = {\n${lines.join('\n')}\n}\n`)

  // 2. Bundle the preload and everything it requires into one file
  const result = await Bun.build({
    entrypoints: [path.join(ROOT, 'src', 'preload.js')],
    outdir: DIST,
    target: 'node',
    format: 'cjs',
    external: ['electron'],
  })
  if (!result.success) {
    for (const message of result.logs) console.error(message)
    return
  }
  console.log(`[build] bundled plugins: ${ids.join(', ') || '(none)'}`)
}

await build()

if (process.argv.includes('--watch')) {
  let timer
  for (const dir of ['src', 'plugins']) {
    fs.watch(path.join(ROOT, dir), { recursive: true }, () => {
      clearTimeout(timer)
      timer = setTimeout(build, 100)
    })
  }
  // electronmon restarts the app when main.js changes and reloads the window when dist/ changes
  Bun.spawn(['bunx', 'electronmon', '.'], { cwd: ROOT, stdio: ['inherit', 'inherit', 'inherit'] })
}
