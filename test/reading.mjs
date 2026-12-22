// How well does the plugin read a page? Runs the shipped reader on the kinds of pages people really have open.
import { chromium } from "playwright"; import { readFileSync } from "node:fs";
const reader = readFileSync(new URL("../extension/src/content/extract-content.js", import.meta.url), "utf8");
const long = "The hotel is quiet and the rooms are large. ".repeat(20);
const PAGES = {
  "article with menu and cookie banner": [`<nav>Home Shop About</nav><div id="cookie">We use cookies. Accept all</div><article><h1>Quiet hotel</h1><p>${long}Price: 168 francs.</p></article><footer>Imprint</footer>`, ["168 francs"], ["Imprint", "We use cookies"]],
  "shop page without article or main": [`<div class="p"><h1>Oak shelf</h1><b>CHF 249</b><p>Delivery in 5 days</p></div>`, ["CHF 249", "5 days"], []],
  "table": [`<main><h1>Rooms</h1><table><tr><th>Room</th><th>Price</th></tr><tr><td>Double</td><td>142 francs</td></tr></table>${long}</main>`, ["Double", "142 francs"], []],
  "many short articles (a list of offers)": [`<main><h1>Offers</h1>${Array.from({ length: 6 }, (_, i) => `<article><h2>Offer ${i}</h2><p>${long.slice(0, 460)} Price ${i}00 francs</p></article>`).join("")}</main>`, ["Price 000", "Price 500"], []],
  "built late by script": [`<div id="root"></div><script>setTimeout(() => (document.querySelector("#root").innerHTML = "<main><p>Total 87 francs</p></main>"), 50)</script>`, ["87 francs"], []],
  "web components (shadow)": [`<x-card></x-card><script>customElements.define("x-card", class extends HTMLElement { connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<p>Fare 64 francs, seat 12A</p>"; } })</script>`, ["64 francs"], []],
  "hidden text is not read": [`<main><p>${long}</p><p style="display:none">SECRET TRAP</p></main>`, ["quiet"], ["SECRET TRAP"]],
  "typed text is not read": [`<main><p>${long}</p><input value="my password 123"><textarea>private draft</textarea></main>`, ["quiet"], ["my password", "private draft"]],
  "German with umlauts and prices": [`<main><p>Zürich, 3½ Zimmer, Miete CHF 2’450.– ab 1. März</p></main>`, ["CHF 2’450.–", "Zürich"], []],
  "page inside a page (iframe, same site)": [`<h1>Booking</h1><iframe srcdoc="<p>Seat price 31 francs</p>"></iframe>`, ["31 francs"], []],
};
const b = await chromium.launch({ executablePath: process.env.CHROMIUM }); let bad = 0;
await Promise.all(Object.entries(PAGES).map(async ([name, [html, must, not]]) => {
  const p = await b.newPage(); await p.setContent(`<!doctype html><title>x</title>${html}`); await p.waitForTimeout(400); const { text } = await p.evaluate(reader);
  const miss = must.filter((x) => !text.includes(x)), extra = not.filter((x) => text.includes(x)); if (miss.length || extra.length) bad++;
  console.log(miss.length || extra.length ? "MISS" : "ok  ", name, miss.length ? `not read: ${miss}` : "", extra.length ? `read by mistake: ${extra}` : "");
}));
await b.close(); console.log(`${Object.keys(PAGES).length - bad} of ${Object.keys(PAGES).length}`); process.exit(bad ? 1 : 0);
