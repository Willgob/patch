# patch

A custom Slack mod designed for Hack Club. It runs the official Slack desktop app with your own CSS and plugins added.

## Run it

Install the Slack desktop app and [Bun](https://bun.sh), then:

```sh
bun install
bun run start
```

The first launch asks you to sign in, because the mod keeps its own Slack profile. Saving a file reloads the window; saving `src/main.js` or a plugin's `main.js` restarts the app.

Open DevTools with `Cmd+Option+I` to see plugin logs, prefixed with `[patch]`.

## Add a plugin

Make a folder in `plugins/` with an `index.js`. It is picked up automatically.

```js
// plugins/BlueNames/index.js
module.exports = {
  enabled: true, // set to false to turn the plugin off

  start(api) {
    api.css(`.c-message__sender_button { color: blue !important; }`)
    api.log('names are blue now')
  },
}
```

`start(api)` gets:

| Helper                       | What it does                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `api.css(text)`              | Adds CSS to Slack.                                                              |
| `api.watch(selector, fn)`    | Calls `fn(element)` for every matching element, and again whenever Slack changes the page. |
| `api.log(...args)`           | `console.log` with your plugin's name in front.                                 |
| `api.call(name, ...args)`    | Runs a function from your plugin's `main.js` and returns a promise of its result. |

`index.js` runs inside the Slack page, which is sandboxed: it can't use Node, read files, or fetch other sites. If you need that, add a `main.js` next to it, like [`plugins/IdvStatus/main.js`](plugins/IdvStatus/main.js):

```js
// plugins/BlueNames/main.js
module.exports = {
  async hello(name) {
    return `hi ${name}`
  },
}
```

Then `await api.call('hello', 'will')` in `index.js` returns `'hi will'`.

## How it works

- `src/main.js` starts first. It loads plugins' `main.js` files, attaches the preload to every Slack page, then runs Slack's own code from its `app.asar`.
- `src/preload.js` runs inside each Slack page before Slack does. It adds `src/theme.css` and starts every enabled plugin.
- `scripts/build.js` bundles the preload and all plugins into `dist/preload.js`, because a sandboxed page can't `require` your files.
