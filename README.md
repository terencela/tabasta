# Tabasta: Finish My Tabs

You have 43 tabs open. Most of them are something you haven't finished: a hotel to choose, a letter to answer, an event to pick.

Tabasta is a browser extension that sorts those tabs into a few things to do and starts each one. It compares the hotels, begins the reply and lists the steps that are left. Your tabs stay open until you press a button, and closed ones can be brought back.

Try it with made-up tabs: https://tabasta.vercel.app/#try

This is the code of the extension, so anyone can check what it does with your tabs.

## What it can see and send

| Question | Answer | Where to check |
|---|---|---|
| Can it read my pages right after installing? | No. The browser asks you per website, after you click. | `optional_host_permissions` in [`manifest.json`](extension/manifest.json) |
| Who can it contact? | Only Claude, the AI from Anthropic. Your browser blocks every other address. | `connect-src` in [`manifest.json`](extension/manifest.json) |
| Does anything go to the makers? | No. There is no server and no tracking. | The same line |
| When does something go to Claude? | Only if you add your own Claude key. Then it sends the names and addresses of your tabs, the text of the pages it prepares, the areas you picked and your earlier choices. | `ask` in [`host.js`](extension/src/panel/host.js) |
| Can I see what was sent? | Yes, word for word, for 7 days. | `writeDown` in [`host.js`](extension/src/panel/host.js) |
| What about bank, health and mail pages? | Known ones are recognised by their address and left out. The list can't know every site. | `isPrivateUrl` in [`urls.js`](extension/src/lib/urls.js) |
| What does it do with my name and email? | It types them into a sign-up form when you press "Fill in". It never ticks a box and never sends the form. They don't go to Claude. | [`fill-form.js`](extension/src/content/fill-form.js) |
| Where are my results and my key kept? | In this browser, unencrypted. | [`storage.js`](extension/src/lib/storage.js), `save` in [`host.js`](extension/src/panel/host.js) |

Without a key it uses the free AI built into Chrome, or plain search. Both work on your computer.

## Install it in Chrome

1. Download this project (green **Code** button, then **Download ZIP**) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** at the top right.
3. Click **Load unpacked** and choose the `extension` folder.

For Safari, use the download on the [website](https://tabasta.vercel.app/#safari).

## Check it yourself

You need Node 22 or newer.

```sh
npm install
npm test            # sorting, private pages, prices, quotes
npm run validate    # the package is complete
npm run build       # builds Anthropic's library again: git shows no change if it is the same
```

`node test/browser.mjs` and `node test/finish.mjs` load the extension into a real Chromium and click through it. The first one also checks that a fresh install can't read a page and can't reach any other address. Tell it where Chromium is with `CHROMIUM=/path/to/chromium`.

## Known limits

- It can't read PDFs, pictures or videos. It sorts those by their title.
- An AI can be wrong. Facts are compared with the words on the page, and those it can't find there are marked "check the page".
- It can't fill in a form that another website shows inside the page. It says so.
- Grouping tabs in the tab bar works in Chrome, not in Safari.

Questions, or found a mistake? [Open an issue](https://github.com/terencela/tabasta/issues).

## Rights

The code is public so you can read and check it. All rights reserved, no licence to reuse it is given. Anthropic's library (Apache 2.0) and the font Schibsted Grotesk (SIL Open Font License) keep their own licences, which are included.
