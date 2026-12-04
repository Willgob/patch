// Runs inside every Slack page, before Slack's own code.
// Slack's pages are sandboxed: this file can only require('electron'),
// so scripts/build.js bundles it together with all the plugins.
const { ipcRenderer, webFrame } = require('electron')
const plugins = require('../dist/plugins.js') // generated list of plugins/<Name>/index.js

webFrame.insertCSS(ipcRenderer.sendSync('patch:get-css'))

// Calls fn(element) for every element matching selector, now and whenever Slack changes the page.
// fn runs again for the same element later, so make it safe to repeat.
const watchers = []
let scheduled = false
function runWatchers() {
  scheduled = false
  for (const { selector, fn } of watchers) {
    for (const element of document.querySelectorAll(selector)) fn(element)
  }
}
new MutationObserver(() => {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(runWatchers) // at most once per frame
}).observe(document, { childList: true, subtree: true })

// What each plugin's start(api) gets
function makeApi(id) {
  return {
    log: (...args) => console.log(`[patch:${id}]`, ...args),
    css: (text) => webFrame.insertCSS(text),
    watch: (selector, fn) => watchers.push({ selector, fn }),
    // Runs a function from this plugin's main.js (which can use Node, fetch any site, etc.)
    call: (method, ...args) => ipcRenderer.invoke('patch:call', id, method, args),
  }
}

for (const [id, plugin] of Object.entries(plugins)) {
  if (!plugin.enabled) continue
  try {
    plugin.start(makeApi(id))
    console.log(`[patch] started ${id}`)
  } catch (error) {
    console.error(`[patch] ${id} crashed:`, error)
  }
}
