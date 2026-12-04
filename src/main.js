// Runs first. Sets up our hooks, then starts the real Slack app.
const { app, ipcMain } = require('electron')
const fs = require('fs')
const path = require('path')

// Where Slack keeps its code on each OS
const CANDIDATES = [
  '/Applications/Slack.app/Contents/Resources/app.asar', // macOS
  '/usr/lib/slack/resources/app.asar', // Linux
]

function findAsar() {
  for (const p of CANDIDATES) {
    if (fs.existsSync(p)) return p
  }
  throw new Error('Could not find Slack. Is it installed?')
}

// Load the main.js half of every enabled plugin (only plugins that need Node, like fetching)
const PLUGINS_DIR = path.join(__dirname, '..', 'plugins')
const mainHalves = {}
for (const id of fs.readdirSync(PLUGINS_DIR)) {
  const mainFile = path.join(PLUGINS_DIR, id, 'main.js')
  if (!fs.existsSync(mainFile)) continue
  if (!require(path.join(PLUGINS_DIR, id, 'index.js')).enabled) continue
  mainHalves[id] = require(mainFile)
}

// The page asks for theme.css (it can't read files itself)
ipcMain.on('patch:get-css', (event) => {
  event.returnValue = fs.readFileSync(path.join(__dirname, 'theme.css'), 'utf8')
})

// A plugin in the page called api.call('something', ...args): run its main.js function
ipcMain.handle('patch:call', (_event, id, method, args) => {
  const fn = mainHalves[id]?.[method]
  if (!fn) throw new Error(`${id} has no main.js function called ${method}`)
  return fn(...args)
})

// Every Slack page gets our preload (built into dist/ by scripts/build.js)
app.on('session-created', (session) => {
  session.registerPreloadScript({
    type: 'frame',
    filePath: path.join(__dirname, '..', 'dist', 'preload.js'),
  })
})

// Separate settings folder so we don't mess with your real Slack
app.setPath('userData', path.join(app.getPath('appData'), 'slack-mod'))

// Hand over to Slack's own startup code
const ASAR = findAsar()
const pkg = JSON.parse(fs.readFileSync(path.join(ASAR, 'package.json'), 'utf8'))
console.log('[patch] starting Slack', pkg.version)
require(path.join(ASAR, pkg.main))
