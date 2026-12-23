import { quickPrepare } from "../lib/quick.js";
import * as real from "./host.js";
import * as demo from "./demo.js";
import { asText, backOn, checkQuotes, firstLook, newMatter, rulesAsText, rulesFromText, settle, sortLocally, TOPICS } from "../lib/matters.js";
import { hostOf, publicAddress, sameSpot } from "../lib/urls.js";
import { calendarFile, eventOf, googleLink } from "../lib/event.js";
import { WEEK, PART_KEYS, backupName, makeBackup, mergeBackup, worthSaving } from "../lib/backup.js";

const inExtension = Boolean(globalThis.chrome?.tabs ?? globalThis.browser?.tabs);
const query = new URLSearchParams(location.search);
const host = globalThis.HALFDONE_SAMPLE || !inExtension || query.has("sample") ? demo : real;
if (query.has("wide") || (inExtension && innerWidth > 760)) document.documentElement.classList.add("wide");

const app = document.getElementById("app");
const toastBox = document.getElementById("toast");
const DEFAULTS = { apiKey: "", prepareAll: true, allWindows: false, speakUp: true, friday: true, allowedHosts: [], weekly: false };
const S = { view: "now", openId: null, run: null, kept: [], rules: [], goals: [], old: [], settings: DEFAULTS, count: 0, noticed: null, busy: "", error: "", later: false, proof: "", sent: [], sites: 0, find: "", undo: null, pile: null, keyIs: "", small: "no", got: 0, paste: false, me: {}, askMe: false, copiedAt: 0 };
const shown = new Map(); // how full each row was drawn last, so the fill can move from there

/* ---------- small tools ---------- */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const put = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(put).join("") : v === false || v == null ? "" : esc(v));
const h = (parts, ...vals) => new Raw(parts.reduce((out, p, i) => out + p + (i < vals.length ? put(vals[i]) : ""), ""));
const NUM = ["Nothing", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const day = (t) => new Date(t).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const withClaude = () => host.sample || Boolean(S.settings.apiKey);
const canAsk = () => withClaude() || S.small === "ready";
const current = () => S.run?.matters.find((m) => m.id === S.openId);
const arrow = h`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>`;
const mark = h`<svg viewBox="0 0 20 20" aria-hidden="true"><rect width="20" height="20" rx="5" fill="#15181c"/><path d="M5 0h5v20H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5Z" fill="#ffd91a"/></svg>`;
const icon = (t) => (t.icon ? h`<img class="ico" src="${t.icon}" alt="" referrerpolicy="no-referrer">` : h`<i class="ico" aria-hidden="true">${(hostOf(t.url)[0] ?? "?").toUpperCase()}</i>`);
document.addEventListener("error", (e) => { if (e.target.matches?.("img.ico")) e.target.style.visibility = "hidden"; }, true);

const saveRun = () => host.save("hd_run", S.run);
const saveKept = () => host.save("hd_kept", S.kept);

/* ---------- drawing ---------- */
const fullness = (m) => ({ waiting: 0, reading: 0.08 + 0.22 * (m.read ?? 0), thinking: 0.36, ready: m.prep?.quick ? 0.3 : 0.5, failed: 0, plain: 0, finished: 1 })[m.status] ?? 0;
const QUICK = { choose: "Prices compared", read: "Key sentences found", do: "What it asks of you" };
const READY = { choose: "Comparison ready", reply: "Reply written", read: "Read for you", do: "Steps ready" };
function state(m) {
  if (m.status === "reading") return `Reading ${many(m.tabs.length, "page")}`;
  if (m.status === "thinking") return "Doing the first half";
  if (m.status === "ready") return m.prep?.quick ? QUICK[m.kind] : READY[m.kind];
  if (m.status === "failed") return "Couldn't prepare this. Open to try again";
  return "Open to get it started";
}
const fill = (m) => h`<i class="fill" data-id="${m.id}" style="transform:scaleX(${shown.get(m.id) ?? 0})"></i>`;
const row = (m) => h`<li><button class="row" data-act="open" data-id="${m.id}" style="view-transition-name:m-${m.id}">${fill(m)}<strong>${m.title}</strong><span>${m.topic && `${m.topic}. `}${many(m.tabs.length, "tab")}. ${state(m)}</span>${arrow}</button></li>`;

function top() {
  const nav = (v, label) => h`<button class="nav" data-act="view" data-view="${v}" ${S.view === v ? new Raw('aria-current="page"') : ""}>${label}</button>`;
  return h`<header class="top"><button class="logo" data-act="view" data-view="now">${mark} Halfdone</button>${nav("kept", "Kept")}${nav("settings", "Settings")}</header>`;
}
const tabLine = (t, side, small) => h`<li>${icon(t)}<button class="name" data-act="focus" data-id="${t.id}" title="${t.title}">${t.title}${small ? h`<small>${small}</small>` : ""}</button>${side}</li>`;

const KEY_SAYS = { checking: "Checking your key", ok: "Your key works.", bad: "Claude didn't accept this key. Copy it again, from sk-ant to the end.", nomodel: "The key is right, but your Claude account can't use the model yet. Check your plan.", unknown: "Saved. It couldn't be checked, because Claude can't be reached right now." };
const keyField = () => h`<input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-" value="${S.settings.apiKey}" data-key>${S.keyIs && h`<p class="keyis ${S.keyIs}" role="status">${KEY_SAYS[S.keyIs]}</p>`}`;

/** While Claude sorts: the person's own tabs, gone over with a highlighter. */
function pileView() {
  return h`<main><div class="start"><h1><span class="now">${many(S.count, "tab")}.</span><span class="was">What's unfinished?</span></h1><p class="say" role="status">${withClaude() ? "Claude is sorting them by title" : canAsk() ? "Your computer is reading the titles. Give it a few seconds" : "Sorting them on your computer"}</p>
    <div class="pile" aria-hidden="true">${S.pile.slice(0, 60).map((t, i) => h`<span class="bit" data-tab="${t.id}" style="--r:${((i * 37) % 9) - 4}deg;--i:${i % 12}">${icon(t)}<i>${t.title}</i></span>`)}</div></div></main>`;
}
/** Every tab flies from the pile to the row it belongs to. */
function gather(from) {
  if (calm.matches || document.hidden) return;
  const layer = document.createElement("div"); layer.className = "layer"; document.body.append(layer);
  S.run.matters.forEach((m, g) => {
    const row = app.querySelector(`button.row[data-id="${m.id}"]`); if (!row) return;
    const to = row.getBoundingClientRect(); const lag = [0, 90, 165, 225, 270][g] ?? 270;
    row.animate([{ opacity: 0, transform: "scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: lag + 330, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" });
    m.tabs.forEach((t, k) => {
      const spot = from.get(t.id); if (!spot || spot.box.top > innerHeight) return;
      const el = spot.el.cloneNode(true); el.style.cssText = `position:fixed;left:0;top:0;width:${spot.box.width}px;animation:none`; layer.append(el);
      const end = `translate(${to.left + 12 + k * 4}px,${to.top + to.height / 2 - 15}px)`;
      el.animate([{ transform: `translate(${spot.box.left}px,${spot.box.top}px)`, opacity: 1 }, { transform: end, opacity: 1, offset: 0.85 }, { transform: end, opacity: 0 }], { duration: 520, delay: lag + Math.min(k, 8) * 12, easing: "cubic-bezier(.77,0,.175,1)", fill: "both" });
    });
  });
  setTimeout(() => layer.remove(), 1000);
}

function startView() {
  if (S.pile) return pileView();
  const due = S.kept.filter((k) => k.state === "later" && k.due <= Date.now());
  return h`<main><div class="start">
    ${host.sample && h`<p class="tag">These are sample tabs. Nothing here is real.</p>`}
    <h1><span class="now">${many(S.count, "tab")} open.</span><span class="was">What's unfinished?</span></h1>
    ${due.length > 0 && h`<ul class="rows">${due.map((k) => h`<li><button class="row" data-act="restore" data-id="${k.id}"><strong>${k.title}</strong><span>Back today, as you asked</span>${arrow}</button></li>`)}</ul>`}
    ${S.noticed && h`<ul class="rows"><li><button class="row" data-act="noticed"><strong>${S.noticed.label}: ${many(S.noticed.tabs.length, "page")}</strong><span>Looks like one decision. Start with this</span>${arrow}</button></li></ul>`}
    <button class="btn main big" data-act="find" ${S.busy || !S.count ? new Raw("disabled") : ""}>${S.busy || (canAsk() ? "Find what's unfinished" : "Sort my tabs")}</button>
    ${S.error && h`<p class="warn" role="alert">${S.error}</p>`}
    <p class="note">${host.sample ? "This is a sample, nothing is sent." : !withClaude() && canAsk() ? "Chrome's own AI does the thinking, right here. Nothing leaves this computer." : canAsk() ? "Names and addresses of your tabs go to Claude, then the pages it prepares and how you chose before. Known bank, health, mail and login pages are left out." : "Works right away. Your tabs are sorted here, and a page is only read when you open its group. Nothing leaves this computer."} <button class="link" data-act="view" data-view="sent">See what was sent</button></p>
    ${care()}
    ${S.small === "download" && !withClaude() && h`<section class="setup"><h2>Want it to weigh things up too?</h2><p><b>Free, no key, nothing leaves your computer.</b> Chrome has its own AI. It downloads it once, about 4 GB.</p>${S.got ? h`<div class="bar" role="progressbar" aria-label="Download" aria-valuenow="${Math.round(S.got * 100)}"><i style="transform:scaleX(${S.got})"></i></div><p role="status">${S.got >= 1 ? "Almost there. Chrome is setting it up." : "Downloading. You can close this and come back."}</p>` : h`<button class="btn main" data-act="getsmall">Turn on the free AI</button>`}</section>`}
    ${(!canAsk() || S.keyIs) && !host.sample && h`<section class="setup"><h2>${canAsk() ? "Ready for the first half." : S.small === "download" ? "Or use Claude." : "Want it to weigh things up too?"}</h2><p>${S.small === "download" && "It is faster and more thorough. "}Halfdone thinks with Claude. Paste your own key once. You pay Anthropic, by our estimate about 50 US cents for 43 tabs.</p><label for="key">Claude API key</label>${keyField()}<p><a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">Create a key at Anthropic</a></p></section>`}
    <div><button class="link" data-act="saveall" ${S.count ? "" : new Raw("disabled")}>Just keep and close all tabs</button></div>
    ${!canAsk() && h`<div><button class="link" data-act="sample">See it with sample tabs</button></div>`}
  </div></main>`;
}

/** The areas a person cares about. One tap each, and their own words. */
const areas = () => [...new Set([...Object.keys(TOPICS), ...S.goals.map((g) => g.name)])].filter(Boolean);
const care = () => h`<section class="care"><h2>What comes first for you?</h2><div class="chips">${areas().map((a) => h`<button class="chip" data-act="care" data-a="${a}" aria-pressed="${S.goals.some((g) => g.name === a && g.active)}">${a}</button>`)}${S.addArea ? h`<input type="text" data-newarea aria-label="Your own area" placeholder="Your own, then Enter" maxlength="24">` : h`<button class="chip plain" data-act="newarea">Add your own</button>`}</div></section>`;
/** What the person can look forward to once nothing is open. */
function ahead() {
  const soon = S.kept.filter((k) => k.state === "later").sort((a, b) => a.due - b.due);
  return h`${soon.length > 0 && h`<section class="ahead"><h3>Coming back</h3><ul class="points">${soon.map((k) => h`<li>${k.title}<span class="note">${day(k.due)}, with the work still done</span></li>`)}</ul></section>`}
    ${S.rules.length > 0 && h`<section class="ahead"><h3>What I learned about how you choose</h3><ul class="points">${S.rules.slice(0, 3).map((r) => h`<li>${r.text}<span class="note">${r.about}</span></li>`)}</ul></section>`}`;
}
function listView() {
  const r = S.run;
  const n = r.matters.length;
  const move = (t) => h`<select data-move="${t.id}" aria-label="Move ${t.title}"><option value="">Move to</option>${r.matters.map((m) => h`<option value="${m.id}">${m.title}</option>`)}<option value="go">Can be closed</option></select>`;
  if (!n && !r.unsure.length && !r.canGo.length) {
    return h`<main><div class="all"><h1>Nothing left.</h1><p class="say">${many(r.count, "tab")} looked through. Everything is kept and can come back.</p><button class="btn" data-act="again">Look again</button></div>${ahead()}</main>`;
  }
  return h`<main><div class="list-head ${n ? "" : "clear"}"><h1><span class="was">${many(r.count, "tab")}.</span><span class="now">${NUM[n] ?? n} ${r.next?.length ? "first" : "left"}.</span></h1><p class="calm">Nothing was closed. A tab closes only when you press a button.</p></div>
    ${host.sample && h`<p class="tag" style="margin-bottom:12px">Sample tabs. Nothing here is real.</p>`}
    <ul class="rows">${r.matters.map(row)}</ul>
    ${!n && ahead()}
    <div class="under">
      ${r.next?.length > 0 && h`<details><summary>Next in line <b>${many(r.next.length, "more thing")}</b></summary><ul class="points">${r.next.map((m) => h`<li>${m.title}<span class="note">${many(m.tabs.length, "tab")}. Moves up when you finish one</span></li>`)}</ul></details>`}
      ${r.canGo.length > 0 && h`<details><summary>Can be closed <b>${many(r.canGo.length, "tab")}</b></summary><ul class="tabs">${r.canGo.map((t) => tabLine(t, h`<button class="link" data-act="keepopen" data-id="${t.id}">Keep</button>`, t.reason))}</ul><button class="btn quiet" data-act="cleargo">Close ${many(r.canGo.length, "tab")}</button></details>`}
      ${r.unsure.length > 0 && h`<details><summary>Not sure <b>${many(r.unsure.length, "tab")}</b></summary><ul class="tabs">${r.unsure.map((t) => tabLine(t, move(t)))}</ul></details>`}
      ${r.locked.length > 0 && h`<details><summary>Left alone <b>${many(r.locked.length, "private page")}</b></summary><p class="note">Not read, not sent. Allow a site if you want help with it.</p><ul class="tabs">${r.locked.map((t) => tabLine(t, h`<button class="link" data-act="allow" data-id="${t.id}">Allow site</button>`))}</ul></details>`}
      ${n > 0 && h`<div class="two">${host.canGroup && h`<button class="btn quiet" data-act="group">${r.grouped ? "Undo the groups in my tab bar" : "Group them in my tab bar"}</button>`}<button class="btn quiet" data-act="report">Copy this as a report</button></div>`}
      <div class="two"><button class="link" data-act="again">Look again</button><button class="link" data-act="view" data-view="sent">See what was sent</button></div>
    </div></main>`;
}

const fact = (id, c, key) => (c.found ? h`<button class="fact" data-act="proof" data-key="${key}" aria-expanded="${S.proof === key}">${c.value}</button>` : h`<span class="gap">${c.value}${c.quote ? " (check the page)" : ""}</span>`);
function body(m) {
  const p = m.prep;
  const tab = (id) => m.tabs.find((t) => t.id === id);
  const source = (i) => tab(i.tabId) && h`<button class="src" data-act="focus" data-id="${i.tabId}">${hostOf(tab(i.tabId).url)}${i.found ? "" : ", check the page"}</button>`;
  if (m.status === "failed") return h`<div><p class="warn" role="alert">${m.problem}</p><br><button class="btn main" data-act="retry">Try again</button></div>`;
  if (m.status === "reading" || m.status === "thinking") return h`<p class="say" role="status">${state(m)}. You can go back, it carries on.</p>`;
  if (!p) return h`<button class="btn main" data-act="retry">Start this for me</button>`;
  if (m.kind === "choose") {
    const pick = p.options.find((o) => o.tabId === p.pickTabId);
    const open = S.proof ? p.options.find((o) => S.proof.startsWith(`${o.tabId}:`)) : null;
    const quote = open?.cells[Number(S.proof.split(":")[1])]?.quote;
    const wide = document.documentElement.classList.contains("wide");
    return h`
      ${pick && h`<section class="pick"><h3>${p.quick ? "Lowest price" : "Take this one"}</h3><b>${pick.name}</b><p class="say">${p.pickReason}</p><div class="two"><button class="btn quiet" data-act="focus" data-id="${pick.tabId}">Open its page</button></div></section>`}
      ${p.question && h`<section><h3>${p.question}</h3><div class="chips">${p.answers.map((a) => h`<button class="chip" data-act="answer" data-a="${a}" aria-pressed="${m.answer === a}">${a}</button>`)}</div></section>`}
      <section><table><thead><tr><th>Option</th>${p.labels.map((l) => h`<th>${l}</th>`)}</tr></thead><tbody>
      ${p.options.map((o) => h`<tr class="${o === pick ? (p.quick ? "best low" : "best") : ""}"><th scope="row"><button data-act="focus" data-id="${o.tabId}">${o.name}</button></th>${o.cells.map((c, i) => h`<td data-label="${c.label}">${fact(o.tabId, c, `${o.tabId}:${i}`)}${wide && S.proof === `${o.tabId}:${i}` && h`<div class="proof"><q>${c.quote}</q></div>`}</td>`)}${!wide && open === o && h`<td class="proof"><q>${quote}</q></td>`}</tr>`)}
      </tbody></table><p class="note" style="margin-top:10px">Tap an underlined fact to see the words on the page. ${p.missing}</p></section>`;
  }
  if (m.kind === "reply") return h`<section class="pick"><h3>They want</h3><p class="say">${p.theyWant}</p></section>
    ${p.fillIn.length > 0 && h`<section><h3>Only you know</h3><ul class="points">${p.fillIn.map((f) => h`<li>${f}</li>`)}</ul></section>`}
    <section><h3 id="dl">Reply to ${p.to}</h3><br><textarea data-draft aria-labelledby="dl">${p.draft}</textarea></section>`;
  if (m.kind === "read") return h`<section class="pick"><b>${p.gist}</b></section><section><ul class="points">${p.points.map((i) => h`<li>${i.text}${source(i)}</li>`)}</ul></section>
    ${p.next.length > 0 && h`<section><h3>What you could do now</h3><ul class="points">${p.next.map((n) => h`<li>${n}</li>`)}</ul></section>`}`;
  return h`<section class="pick"><p class="say">${p.gist}</p></section><section><ul class="points steps">${p.steps.map((i, n) => h`<li><label><input type="checkbox" data-step="${n}" ${i.done ? new Raw("checked") : ""}><span>${i.text}</span></label>${source(i)}</li>`)}</ul></section>`;
}

/* ---------- finishing: the calendar and the form ---------- */
const ME = [["first", "First name", "given-name"], ["last", "Last name", "family-name"], ["email", "Email", "email"], ["phone", "Phone", "tel"], ["company", "Company", "organization"], ["role", "Job title", "organization-title"], ["city", "City", "address-level2"]];
const meFields = () => h`<div class="me">${ME.map(([k, name, auto]) => h`<label>${name}<input type="${k === "email" ? "email" : "text"}" id="me-${k}" data-me="${k}" autocomplete="${auto}" maxlength="120" ${["first", "last", "email"].includes(k) ? "" : new Raw('placeholder="optional"')} value="${S.me[k] ?? ""}"></label>`)}</div>`;
/** The one page of this matter that can be finished: the chosen one, or the first with a form or a day. */
function ending(m) {
  if (m.kind === "reply" || m.status !== "ready") return null;
  const good = (t) => t && (m.kind === "do" ? t.form || t.event : m.kind === "read" ? t.event?.declared : t.event ? t.event.declared || t.form : t.form);
  if (m.kind === "choose") { const t = m.tabs.find((x) => x.id === m.prep.pickTabId); return good(t) ? t : null; }
  return m.tabs.find((t) => t.form && t.event) ?? m.tabs.find(good) ?? null;
}
function finisher(m) {
  const t = ending(m); if (!t) return "";
  const e = t.event, f = t.filled;
  return h`<section class="finish"><h3>Finish it now</h3>
    ${m.tabs.length > 1 && h`<p class="note">For ${e?.title || t.title}</p>`}
    ${e && h`<div class="cal"><label>Event day<input type="date" data-ev="date" id="ev-date" value="${e.date}"></label><label>Starts<input type="time" data-ev="time" id="ev-time" value="${e.time}"></label></div>
      ${(e.guessed || !e.declared) && h`<p class="note">${e.guessed ? "The page doesn't clearly say the year or time zone. Please check the day." : "Found in the text of the page. Please check the day."}</p>`}
      <div class="two"><button class="btn quiet" data-act="gcal">Add to Google Calendar</button><button class="btn quiet" data-act="ics">Add to another calendar</button></div><p class="note">You press Save in your calendar yourself.</p>`}
    ${S.askMe ? h`<div class="askme"><p class="say">What should go into sign-up forms? You type it once. It stays in this browser and is only typed into a page when you press the button.</p>${meFields()}<button class="btn main" data-act="fillin">Save and fill in the form</button></div>`
      : h`<button class="btn ${f?.found ? "quiet" : "main"}" data-act="fillin">${f?.found ? "Fill in again" : "Fill in the sign-up form"}</button>`}
    ${f?.found && h`<div class="filled" role="status"><p><b>${f.filled.length ? `Filled in: ${f.filled.join(", ")}.` : "Nothing was empty that I know."}</b></p>${f.left.length > 0 && h`<p>Still for you on the page: ${f.left.join(", ")}.</p>`}<p>${host.sample ? "This is a sample, no real form was touched." : `Check everything, then press ${f.button ? `"${f.button}"` : "the button"} on the page yourself. Halfdone never sends a form.`}</p></div>`}
    ${f && !f.found && h`<p class="filled" role="status">${f.why === "private" ? "This page asks you to log in or pay. Halfdone stays out of those." : f.why === "no" ? "Your browser needs your yes for this site first. Press the button again and allow it." : f.framed ? "I can't type into this form, because another website shows it inside the page. Please fill it in yourself." : "I can't see a form yet. On the page, press its own register button. When the form is open, come back and press this again."}</p>`}
  </section>`;
}
function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** Everything that is kept, as a file in the person's own Downloads folder. */
async function saveCopy(quiet) {
  const copyOf = makeBackup(await host.loadAll([...PART_KEYS, "hd_run"]));
  if (!worthSaving(copyOf)) { if (!quiet) toast("There is nothing to copy yet."); return false; }
  download(backupName(), "application/json", JSON.stringify(copyOf, null, 1));
  S.copiedAt = Date.now(); await host.save("hd_copied", S.copiedAt);
  toast("A copy is in your Downloads folder.");
  return true;
}

function mainButton(m, n) {
  const pick = m.kind === "choose" && m.prep?.options.find((o) => o.tabId === m.prep.pickTabId);
  if (pick && m.tabs.length > 1) return h`<button class="btn main big" data-act="take">Take it, close the other ${m.tabs.length - 1}</button>`;
  if (m.kind === "reply" && m.prep && !m.copied) return h`<button class="btn main big" data-act="copyreply">Copy reply</button>`;
  if (m.kind === "do" && ending(m)?.filled?.found) return h`<button class="btn quiet big" data-act="done">I've sent it, close ${n}</button>`;
  return h`<button class="btn main big" data-act="done">${m.copied ? "Sent" : "Done"}, close ${n}</button>`;
}
function matterView(m) {
  const used = S.rules.filter((r) => m.prep?.usedRules?.includes(r.id));
  const others = S.run.matters.filter((x) => x !== m);
  const n = many(m.tabs.length, "tab");
  return h`<main><button class="back" data-act="list">Back to all ${S.run.matters.length > 1 ? S.run.matters.length : ""}</button>
  <div class="matter"><div class="hero" style="view-transition-name:m-${m.id}">${fill(m)}<h2>${m.title}</h2><p>${n}. ${state(m)}</p><label class="area"><span>Area</span><select data-area>${!m.topic && h`<option value="">Not sure</option>`}${areas().map((a) => h`<option ${a === m.topic ? new Raw("selected") : ""}>${a}</option>`)}</select></label></div>
    ${body(m)}
    ${finisher(m)}
    ${m.prep?.quick && m.status === "ready" && h`<p class="note">Found by plain search, without an AI. ${canAsk() ? h`<button class="link" data-act="retry">Go deeper with the AI</button>` : h`<button class="link" data-act="view" data-view="settings">Add an AI that weighs things up</button>`}</p>`}
    ${used.length > 0 && h`<p class="used">Used what you told me before: ${used.map((r) => r.text).join(", ")}. <button class="link" data-act="view" data-view="settings">Change</button></p>`}
    ${m.prep && h`<div class="two">${(m.kind !== "reply" || m.copied) && h`<button class="btn quiet" data-act="copy">Copy ${{ choose: "table", reply: "reply again", read: "notes", do: "steps" }[m.kind]}</button>`}<button class="btn quiet" data-act="handover">Copy for ChatGPT or Claude</button>${m.kind === "choose" && !host.sample && !document.documentElement.classList.contains("wide") && h`<button class="btn quiet" data-act="wide">Open as a full page</button>`}</div>`}
    <details><summary>The tabs behind this <b>${m.tabs.length}</b></summary><ul class="tabs">${m.tabs.map((t) => tabLine(t, h`<select data-move="${t.id}" aria-label="Move ${t.title}"><option value="">Move to</option>${others.map((o) => h`<option value="${o.id}">${o.title}</option>`)}<option value="unsure">Not part of this</option></select>`))}</ul></details>
  </div>
  <div class="end">${S.later
      ? h`<h3>Remind me later</h3><div class="when">${[["tonight", "Tonight"], ["tomorrow", "Tomorrow"], ["friday", "Friday"], ["monday", "Monday"]].map(([v, l]) => h`<button class="btn quiet" data-act="later" data-when="${v}">${l}</button>`)}<input type="date" aria-label="Another day" data-date value="${S.date ?? ""}" min="${new Date(Date.now() + 864e5).toLocaleDateString("sv")}"></div>${S.date && h`<button class="btn main" data-act="ondate">Remind me on ${day(new Date(`${S.date}T09:00`))}</button>`}<button class="link" data-act="nolater">Cancel</button>`
      : h`${mainButton(m, n)}<div class="two"><button class="btn quiet" data-act="showlater">Remind me later</button><button class="btn quiet" data-act="letgo">Close all ${m.tabs.length}</button></div><p class="note">Closed tabs stay under Kept. <button class="link" data-act="keeptabs">Done, but keep the tabs open</button></p>`}
  </div></main>`;
}

const STATE = { done: "Done", later: "Comes back", gone: "Let go", saved: "Kept" };
function keptView() {
  const q = S.find.toLowerCase();
  const hit = (k) => !q || JSON.stringify([k.title, k.topic, k.prep, k.tabs.map((t) => [t.title, t.url, t.excerpt])]).toLowerCase().includes(q);
  const items = S.kept.filter(hit).sort((a, b) => b.closedAt - a.closedAt);
  const old = S.old.filter(hit);
  return h`<main><div class="set"><h2>Everything you closed</h2><input type="search" data-find placeholder="Find a word from any page" aria-label="Find in kept tabs" value="${S.find}">
    <div class="kept">${items.map((k) => h`<details><summary>${k.title}<b>${k.state === "later" ? day(k.due) : STATE[k.state]}</b></summary>
      <p class="note">${many(k.tabs.length, "tab")}, closed ${day(k.closedAt)}</p><ul class="tabs">${k.tabs.map((t) => h`<li>${icon(t)}<a class="name" href="${t.url}" target="_blank" rel="noopener noreferrer" style="line-height:44px">${t.title}</a><span></span></li>`)}</ul>
      <div class="two"><button class="btn main" data-act="restore" data-id="${k.id}">Open again</button>${k.prep && h`<button class="btn quiet" data-act="copykept" data-id="${k.id}">Copy the result</button>`}<button class="btn quiet" data-act="forget" data-id="${k.id}">Delete</button></div></details>`)}
    ${old.map((s) => h`<details><summary>${s.title}<b>Kept</b></summary><p class="note">${s.summary}</p><ul class="tabs">${s.tabs.map((t) => h`<li>${icon(t)}<a class="name" href="${t.url}" target="_blank" rel="noopener noreferrer" style="line-height:44px">${t.title}</a><span></span></li>`)}</ul><div class="two"><button class="btn main" data-act="openold" data-id="${s.id}">Open again</button><button class="btn quiet" data-act="forgetold" data-id="${s.id}">Delete</button></div></details>`)}</div>
    ${!items.length && !old.length && h`<p>${q ? "No kept page has that word." : "Nothing here yet. Whatever you finish is kept here, so closing is always safe."}</p>`}
    ${!host.sample && (items.length > 0 || old.length > 0) && !q && h`<p class="note">This list is only in this browser. <button class="link" data-act="savecopy">Save a copy</button></p>`}</div></main>`;
}

function settingsView() {
  const s = S.settings;
  const flip = (key, label, small) => h`<label class="flip"><span>${label}<small>${small}</small></span><input type="checkbox" data-set="${key}" ${s[key] ? new Raw("checked") : ""}></label>`;
  return h`<main><div class="set"><h2>Settings</h2>
    ${!host.sample && h`<section><h3>Who does the thinking</h3><p>${withClaude() ? "Claude, with your key. Delete the key to use only your computer." : S.small === "ready" ? "Chrome's own AI, on this computer. Free, and nothing leaves. Claude is faster and more thorough." : S.small === "download" ? "No AI yet. Halfdone finds prices and key sentences by itself. Chrome's free AI or Claude can weigh things up and write." : "No AI. Halfdone finds prices and key sentences by itself. This computer can't run Chrome's free AI. With a Claude key it can weigh things up and write."}</p>${S.small === "download" && !withClaude() && h`<button class="btn main" data-act="getsmall">${S.got ? "Downloading" : "Turn on the free AI, about 4 GB"}</button>`}</section><section><h3><label for="key">Claude API key</label></h3>${keyField()}<p>Kept in this browser only. You pay Claude directly for what you use. <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">Get a key</a></p></section>`}
    <section><h3>How you choose</h3><p>Learned from your answers and used next time.</p>${S.rules.map((r) => h`<div class="rule"><span>${r.text}<small class="note" style="display:block">${r.about}</small></span><button class="link" data-act="unrule" data-id="${r.id}">Forget</button></div>`)}${!S.rules.length && h`<p>Nothing yet. Answer a question in a comparison and it appears here.</p>`}
      <div class="two">${S.rules.length > 0 && h`<button class="btn quiet" data-act="sharerules">Copy for a colleague</button>`}<button class="btn quiet" data-act="pasterules">Add someone's choices</button></div>
      ${S.paste && h`<textarea class="short" data-paste aria-label="Paste the choices here" placeholder="- What matters most to you? → Quiet nights"></textarea><button class="btn main" data-act="addrules">Add them</button>`}</section>
    <section><h3>Your details for sign-up forms</h3><p>Kept in this browser only. They go into a form when you press "Fill in", and never to Claude.</p>${meFields()}</section>
    ${!host.sample && h`<section><h3>A copy, in case something goes wrong</h3><p>Everything you kept, your open things and what I learned about how you choose, in one file. Your Claude key and your details for forms are not in it. Anyone who has the file can read it.${S.copiedAt ? ` Last copy: ${day(S.copiedAt)}.` : ""}</p><div class="two"><button class="btn quiet" data-act="savecopy">Save a copy</button><button class="btn quiet" data-act="pickcopy">Bring a copy back</button></div><input type="file" accept=".json,application/json" data-copyfile hidden aria-label="Copy to bring back">${flip("weekly", "Save a copy every week", "Into your Downloads folder, when you open Halfdone.")}</section>`}
    <section><h3>How it works</h3>${flip("prepareAll", "Prepare everything right away", "Off: a page is only read when you open its row.")}${flip("speakUp", "Speak up when tabs belong together", "At most once a day. Noticed on your computer.")}${flip("friday", "Clear out on Fridays", "One reminder on Friday afternoon: what is open, what is ready.")}${flip("allWindows", "Look at all windows", "Off: only the window you are in.")}</section>
    <section><h3>What comes first for you</h3><p>These areas are shown on top. Add words or websites that belong to them.</p>${S.goals.map((g, i) => h`<div class="goal"><input type="text" value="${g.name}" data-goal="${i}" data-f="name" aria-label="Name"><input type="checkbox" data-goal="${i}" data-f="active" aria-label="Use ${g.name}" ${g.active ? new Raw("checked") : ""}><input class="words" type="text" value="${g.description}" data-goal="${i}" data-f="description" aria-label="Words for ${g.name}"></div>`)}<button class="btn quiet" data-act="addgoal">Add something</button></section>
    <section><h3>Who can see what</h3><p>Halfdone can only connect to Claude. Your browser blocks everything else.</p><button class="btn quiet" data-act="view" data-view="sent">See what was sent</button>${S.sites > 0 && h`<p>It may read ${many(S.sites, "site")} you agreed to.</p><button class="btn quiet" data-act="dropsites">Take that back</button>`}</section>
    <section><h3>Private sites</h3><p>Bank, health, mail and login pages are recognised by their address and left out. Sites you allowed:</p>${s.allowedHosts.map((a) => h`<div class="rule"><span>${a}</span><button class="link" data-act="disallow" data-host="${a}">Stop</button></div>`)}${!s.allowedHosts.length && h`<p>None.</p>`}<p>With Claude, Anthropic may store the pages it reads for up to 30 days.</p></section>
  </div></main>`;
}

function sentView() {
  const time = (at) => new Date(at).toLocaleString([], { ...(new Date(at).toDateString() === new Date().toDateString() ? {} : { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" });
  return h`<main><div class="set"><h2>${S.sent.length ? "What Claude got from you" : "No messages in this list."}</h2>
    <p>${S.sent.length ? "Every message to Claude, word for word. Nothing goes anywhere else, your browser blocks it. Messages are deleted here after 7 days." : host.sample ? "Sample tabs never leave the page." : "When something goes to Claude, you can read it here for 7 days, word for word. Chrome's own AI works on this computer and sends nothing."}</p>
    <div class="kept log">${S.sent.map((s) => h`<details><summary>${s.what}<b>${time(s.at)}</b></summary><pre class="sent" tabindex="0">${s.text}</pre></details>`)}</div>
    ${S.sent.length > 0 && h`<button class="btn quiet" data-act="clearsent">Delete this list</button>`}</div></main>`;
}

/** Redraws, but keeps the place: the button or field in use and the lists somebody has opened. */
const label = (el) => el.firstChild?.textContent.trim();
function draw(fresh = false) {
  const m = current();
  const at = document.activeElement; const had = app.contains(at);
  const same = had && !fresh && (at.id ? `#${at.id}` : Object.entries(at.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${CSS.escape(v)}"]`).join("") || (at.matches("summary") && at));
  const open = fresh ? [] : [...app.querySelectorAll("details[open] > summary")].map(label);
  const caret = same && at.matches("textarea") ? at.selectionStart : null;
  app.innerHTML = put([top(), S.view === "kept" ? keptView() : S.view === "settings" ? settingsView() : S.view === "sent" ? sentView() : m ? matterView(m) : S.run ? listView() : startView()]);
  for (const s of app.querySelectorAll("details > summary")) if (open.includes(label(s))) s.parentElement.open = true;
  if (had || fresh) {
    const to = typeof same === "string" ? app.querySelector(same) : same && [...app.querySelectorAll("summary")].find((s) => label(s) === label(same));
    const head = app.querySelector("main h1, main h2");
    if (to) { to.focus({ preventScroll: true }); if (caret !== null) to.setSelectionRange(caret, caret); } else if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const el of app.querySelectorAll(".fill")) {
      const it = S.run?.matters.find((x) => x.id === el.dataset.id);
      if (!it) continue;
      shown.set(it.id, fullness(it));
      el.style.transform = `scaleX(${fullness(it)})`;
    }
  }));
}
function go(change) {
  change(); // at once, because the transition below draws a moment later
  const act = () => { draw(true); scrollTo(0, 0); };
  if (document.startViewTransition && !calm.matches && !document.hidden) document.startViewTransition(act);
  else act();
}
let toastTimer;
function toast(text, undo) {
  clearTimeout(toastTimer);
  S.undo = undo ?? null;
  toastBox.innerHTML = put(h`<div class="toast"><span>${text}</span>${undo && h`<button data-act="undo">Undo</button>`}</div>`);
  toastTimer = setTimeout(() => { toastBox.innerHTML = ""; S.undo = null; }, undo ? 9000 : 3500);
}

/* ---------- doing ---------- */
async function find() {
  S.busy = "Looking through your tabs"; S.error = "";
  try {
    const all = await host.tabs(S.settings.allWindows);
    const look = firstLook(all.filter((t) => !t.pinned), S.settings.allowedHosts);
    if (canAsk()) await host.allow(look.open); // without a yes, tabs are still sorted by title
    S.count = all.length; S.pile = all; draw(); scrollTo(0, 0);
    const sorted = canAsk() && look.open.length ? settle(await host.sort(S.settings.apiKey, look.open, S.goals), look.open, S.goals) : sortLocally(look.open, S.goals);
    if (!canAsk() && !calm.matches) await new Promise((r) => setTimeout(r, 450)); // long enough to see what happens
    const from = new Map([...app.querySelectorAll(".bit")].map((el) => [Number(el.dataset.tab), { el, box: el.getBoundingClientRect() }]));
    S.busy = ""; S.pile = null; S.keyIs = ""; Object.assign(S, { run: { at: Date.now(), count: all.length, matters: sorted.matters, canGo: [...look.canGo, ...sorted.canGo], unsure: sorted.unsure, locked: look.locked, next: sorted.next } });
    if (S.view === "now") { draw(); scrollTo(0, 0); gather(from); }
    await saveRun();
    if (canAsk() && S.settings.prepareAll) prepareWaiting();
  } catch (err) {
    S.busy = ""; S.pile = null; S.error = err?.message || "That didn't work. Try again."; draw();
  }
}
async function prepareWaiting() {
  const queue = S.run.matters.filter((m) => m.status === "waiting");
  const worker = async () => { for (let m; (m = queue.shift()); ) await prepareOne(m); };
  await Promise.all([worker(), worker()]);
}
const alive = (m) => S.run?.matters.includes(m);
function refresh(m) {
  // Never redraw a page somebody is reading or typing in because of a different row.
  if (S.view === "now" && alive(m) && (!S.openId || S.openId === m.id)) draw();
}
async function prepareOne(m, answer = "") {
  const turn = (m.turn = (m.turn ?? 0) + 1);
  const mine = () => alive(m) && m.turn === turn;
  m.status = "reading"; m.read = 0; refresh(m);
  try {
    const pages = [];
    for (const t of m.tabs) {
      const page = await host.read(t);
      if (page.excerpt) t.excerpt = page.excerpt;
      t.event = eventOf(page); t.form = Boolean(page.form); t.filled = null;
      pages.push(page);
      if (!mine()) return;
      m.read = pages.length / m.tabs.length;
      const el = app.querySelector(`.fill[data-id="${m.id}"]`);
      if (el) { shown.set(m.id, fullness(m)); el.style.transform = `scaleX(${fullness(m)})`; }
    }
    if (!pages.some((p) => p.text)) throw new Error("Halfdone couldn't read these pages. Try again and say yes when your browser asks, or open one of them first.");
    let prep;
    if (canAsk()) { m.status = "thinking"; refresh(m); prep = await host.prepare(S.settings.apiKey, m, pages, S.rules, answer); }
    else { const q = quickPrepare(m, pages); m.kind = q.kind; m.title = m.title.replace(/^Finish (?=.)/, q.kind === "choose" ? "Decide: " : q.kind === "read" ? "Read: " : "Finish "); prep = q.prep; }
    if (!mine()) return;
    m.prep = checkQuotes(prep, m.kind, pages);
    m.status = "ready";
  } catch (err) {
    if (!mine()) return;
    m.status = "failed"; m.problem = err?.message || "That didn't work. Try again.";
  }
  refresh(m); await saveRun();
}

async function finish(m, how, due, stay = null) {
  // A page that was open twice goes together with its twin.
  const spots = new Set(m.tabs.map((t) => sameSpot(t.url)));
  const twins = stay === "all" ? [] : S.run.canGo.filter((t) => spots.has(sameSpot(t.url)));
  const { closed, kept } = stay === "all" ? { closed: [], kept: [] } : await host.close([...m.tabs.filter((t) => t.id !== stay), ...twins]);
  S.run.canGo = S.run.canGo.filter((t) => !twins.includes(t));
  const entry = { ...m, state: how, closedAt: Date.now(), due: due ?? null };
  const at = S.run.matters.indexOf(m);
  S.kept.unshift(entry);
  await saveKept();
  if (how === "done") { // the second half fills up, then the row leaves
    const el = app.querySelector(".hero .fill");
    if (el && !calm.matches) { el.style.transform = "scaleX(1)"; await new Promise((r) => setTimeout(r, 520)); }
  }
  go(() => { S.run.matters.splice(at, 1); if (S.run.next?.length && S.run.matters.length < 5) S.run.matters.push(S.run.next.shift()); S.openId = null; S.later = false; S.proof = ""; });
  await saveRun();
  if (canAsk() && S.settings.prepareAll) prepareWaiting();
  const said = how === "later" ? `Back ${day(due)}.` : how === "done" ? "Done." : "Let go.";
  const rest = stay === "all" ? " All tabs stay open." : kept.length ? ` ${kept.length === 1 ? `One tab stays open, because ${kept[0].why}.` : `${kept.length} tabs stay open, because they are pinned, half filled in or off limits.`}` : ` ${many(closed.length - twins.length, "tab")} closed${twins.length ? `, and ${twins.length} that ${twins.length === 1 ? "was" : "were"} open twice` : ""}.`;
  toast(said + rest, () => restore(entry.id, at));
}
async function restore(id, at = 0) {
  const k = S.kept.find((x) => x.id === id);
  if (!k) return;
  const back = await host.reopen(k.tabs);
  const ids = new Map(back.map((t) => [t.oldId, t.id]));
  const move = (o) => { if (ids.has(o.tabId)) o.tabId = ids.get(o.tabId); };
  const m = { ...k, tabs: back.map(({ oldId, ...t }) => t) };
  if (m.prep) {
    m.prep = structuredClone(m.prep);
    for (const list of [m.prep.options, m.prep.points, m.prep.steps]) list?.forEach(move);
    if (ids.has(m.prep.pickTabId)) m.prep.pickTabId = ids.get(m.prep.pickTabId);
  }
  delete m.state; delete m.due; delete m.closedAt;
  S.kept = S.kept.filter((x) => x !== k);
  go(() => {
    S.run ??= { at: Date.now(), count: m.tabs.length, matters: [], canGo: [], unsure: [], locked: [] };
    S.run.matters.splice(at, 0, m); S.view = "now"; S.openId = null;
  });
  await Promise.all([saveRun(), saveKept()]);
}
async function keepAndClose(title, tabs) {
  const { closed, kept } = await host.close(tabs);
  const entry = { ...newMatter(title, "do", closed), status: "plain", state: "saved", closedAt: Date.now(), due: null };
  if (closed.length) S.kept.unshift(entry);
  await saveKept();
  toast(`${many(closed.length, "tab")} closed and kept.${kept.length ? ` ${kept.length} stayed open.` : ""}`, closed.length ? async () => {
    await host.reopen(closed); S.kept = S.kept.filter((k) => k !== entry); await saveKept(); await count(); draw();
  } : null);
}
async function count() { S.count = (await host.tabs(S.settings.allWindows)).length; }
const saveSettings = () => host.save("hd_settings", S.settings);
async function copy(text, said) {
  let ok = await navigator.clipboard?.writeText(text).then(() => true, () => false);
  if (!ok) { // older way, for pages where the newer one is switched off
    const box = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(box); box.select(); ok = document.execCommand("copy"); box.remove();
  }
  toast(ok ? said : "Your browser blocked copying. Click into the panel, then try again.");
  return ok;
}

const endIt = async (how, due) => { const m = current(); await host.allow(m.tabs); await finish(m, how, due); };
const ACTS = {
  view: async (d) => { if (d.view === "sent") S.sent = await host.load("hd_sent", []); if (d.view === "settings") S.small = await host.smallState(); if (d.view === "settings") S.sites = await host.siteCount(); go(() => { S.view = d.view; if (d.view === "now") S.openId = null; }); },
  find, again: async () => { await count(); go(() => { S.run = null; S.openId = null; }); await saveRun(); },
  open: (d) => { go(() => { S.openId = d.id; S.later = false; S.proof = ""; }); const m = current() ?? S.run.matters.find((x) => x.id === d.id); if (m.status === "waiting") host.allow(m.tabs).then(() => prepareOne(m)); },
  list: () => go(() => { S.openId = null; S.later = false; }),
  focus: (d) => { const r = S.run; const t = [...r.matters.flatMap((m) => m.tabs), ...r.canGo, ...r.unsure, ...r.locked].find((x) => x.id === Number(d.id)); if (t) return host.focus(t); },
  retry: async () => { const m = current(); await host.allow(m.tabs); await prepareOne(m); },
  proof: (d) => { S.proof = S.proof === d.key ? "" : d.key; draw(); app.querySelector(`[data-key="${d.key}"]`)?.focus(); },
  answer: async (d) => {
    const m = current(); m.answer = d.a;
    const about = m.prep.question;
    S.rules = [{ id: crypto.randomUUID(), about: `${about} (${m.title})`, text: d.a }, ...S.rules.filter((r) => r.about !== `${about} (${m.title})`)].slice(0, 40);
    await host.save("hd_rules", S.rules);
    toast(`Remembered: ${d.a}.`);
    await prepareOne(m, `Question: ${about} Answer: ${d.a}.`);
  },
  fillin: async () => {
    const m = current(), t = ending(m);
    for (const el of app.querySelectorAll(".askme [data-me]")) S.me[el.dataset.me] = el.value.trim();
    if (!S.me.email || !(S.me.first || S.me.last)) { const asked = S.askMe; S.askMe = true; draw(); app.querySelector(asked && (S.me.first || S.me.last) ? "#me-email" : "#me-first")?.focus(); if (asked) toast("I need at least a name and an email."); return; }
    S.askMe = false; if (!host.sample) await host.save("hd_me", S.me);
    t.filled = await host.fill(t, S.me, S.settings.allowedHosts);
    toastBox.innerHTML = ""; draw(); app.querySelector(".filled")?.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" }); await saveRun();
  },
  gcal: () => { const t = ending(current()); if (!t.event.date) return toast("Pick a day first."); open(googleLink(t.event, `https://${publicAddress(t.url)}`), "_blank", "noopener,noreferrer"); },
  ics: () => { const t = ending(current()); if (!t.event.date) return toast("Pick a day first."); download(`${t.event.title.replace(/[^\p{L}\p{N} ]/gu, "").trim().slice(0, 50) || "event"}.ics`, "text/calendar", calendarFile(t.event, t.url)); toast("Saved. Open the file to add it to your calendar."); },
  savecopy: async () => { await saveCopy(); if (S.view === "settings") draw(); },
  pickcopy: () => app.querySelector("[data-copyfile]").click(),
  copy: () => { const m = current(); return copy(asText(m), "Copied."); },
  copykept: (d) => copy(asText(S.kept.find((k) => k.id === d.id)), "Copied."),
  report: () => { const r = S.run; const rest = [["Can be closed", r.canGo], ["Not sure", r.unsure], ["Left alone, not read", r.locked]].filter(([, l]) => l.length); return copy([...r.matters.map(asText), ...rest.map(([name, l]) => `# ${name}\n\n${l.map((t) => `- ${t.title}: ${t.url}`).join("\n")}`)].join("\n\n"), "Report copied. Paste it into a note or a mail."); },
  group: async () => {
    const r = S.run;
    if (r.grouped) { await host.ungroupTabs(r.grouped); r.grouped = null; toast("Your tab bar is as it was."); }
    else { const was = await host.groupTabs(r.matters); r.grouped = was.length ? was : null; toast(was.length ? `${many(was.length, "tab")} grouped. All of them are still open.` : "These tabs are in groups already."); }
    draw(); await saveRun();
  },
  handover: () => { const m = current(); return copy(`Help me finish this: ${m.title}\n\nThis is what I have so far:\n\n${asText(m)}\n\n${S.rules.length ? `How I choose: ${S.rules.map((r) => r.text).join(", ")}.\n\n` : ""}Pages:\n${m.tabs.map((t) => `- ${t.title}: ${t.url}`).join("\n")}`, "Copied. Paste it into ChatGPT or Claude."); },
  wide: () => host.openWide(),
  take: async () => { const m = current(); await host.allow(m.tabs); const pick = m.tabs.find((t) => t.id === m.prep.pickTabId); await host.focus(pick); await finish(m, "done", null, pick.id); },
  copyreply: async () => { const m = current(); if (await copy(asText(m), "Copied. Paste it into your answer.")) { m.copied = true; draw(); await saveRun(); } },
  keeptabs: () => finish(current(), "done", null, "all"),
  done: () => endIt("done"), letgo: () => endIt("gone"),
  showlater: () => { S.later = true; draw(); }, nolater: () => { S.later = false; draw(); },
  later: (d) => endIt("later", backOn(d.when)),
  ondate: async () => { const t = new Date(`${S.date}T09:00`).getTime(); S.date = null; await endIt("later", t); },
  getsmall: async () => {
    if (S.got) return; S.got = 0.01; draw();
    try { await host.smallGet((v) => { S.got = Math.max(S.got, v); const bar = app.querySelector(".bar i"); if (bar && v < 1) bar.style.transform = `scaleX(${v})`; else draw(); }); } finally { S.got = 0; S.small = await host.smallState(); }
    draw(); toast(S.small === "ready" ? "The free AI is on." : "It isn't ready yet. Try again in a moment.");
  },
  clearsent: async () => { const was = S.sent; const put = async (l) => { S.sent = l; await host.save("hd_sent", l); draw(); }; await put([]); toast("List deleted.", () => put(was)); },
  dropsites: async () => { await host.dropSites(); S.sites = 0; draw(); toast("Done. It can't read any site now."); },
  undo: async () => { const u = S.undo; toastBox.innerHTML = ""; S.undo = null; await u?.(); },
  restore: (d) => restore(d.id),
  forget: async (d) => { const i = S.kept.findIndex((k) => k.id === d.id); const [gone] = S.kept.splice(i, 1); await saveKept(); draw(); toast("Deleted.", async () => { S.kept.splice(i, 0, gone); await saveKept(); draw(); }); },
  forgetold: async (d) => { const was = S.old; await host.deleteSession(d.id); S.old = await host.getSessions(); draw(); toast("Deleted.", async () => { await host.saveSessions(was); S.old = was; draw(); }); },
  openold: (d) => host.reopen(S.old.find((s) => s.id === d.id).tabs.map((t) => ({ ...t, id: t.tabId }))),
  keepopen: async (d) => { const i = S.run.canGo.findIndex((t) => t.id === Number(d.id)); S.run.unsure.push(...S.run.canGo.splice(i, 1)); draw(); await saveRun(); },
  cleargo: async () => { const list = S.run.canGo; await host.allow(list); S.run.canGo = []; draw(); await keepAndClose("Tabs that could go", list); await saveRun(); },
  allow: async (d) => {
    const t = S.run.locked.find((x) => x.id === Number(d.id)); const site = hostOf(t.url);
    S.settings.allowedHosts = [...new Set([...S.settings.allowedHosts, site])]; await saveSettings();
    S.run.unsure.push(...S.run.locked.filter((x) => hostOf(x.url) === site)); S.run.locked = S.run.locked.filter((x) => hostOf(x.url) !== site);
    draw(); await saveRun(); toast(`${site} allowed. Its tabs are under Not sure.`);
  },
  disallow: async (d) => { S.settings.allowedHosts = S.settings.allowedHosts.filter((a) => a !== d.host); await saveSettings(); draw(); },
  noticed: async () => {
    const n = S.noticed; const m = newMatter(`Decide: ${n.label}`, "choose", n.tabs);
    go(() => { S.run = { at: Date.now(), count: S.count, matters: [m], canGo: [], unsure: [], locked: [] }; S.openId = m.id; S.noticed = null; });
    await host.allow(m.tabs); await prepareOne(m);
  },
  saveall: async () => { const all = (await host.tabs(S.settings.allWindows)).filter((t) => !t.pinned); await host.allow(firstLook(all, S.settings.allowedHosts).open); await keepAndClose(`All tabs, ${day(Date.now())}`, all); await count(); draw(); },
  sample: () => { location.search = "?sample"; },
  unrule: async (d) => { const was = S.rules; const put = async (l) => { S.rules = l; await host.save("hd_rules", l); draw(); }; await put(was.filter((r) => r.id !== d.id)); toast("Forgotten.", () => put(was)); },
  sharerules: () => copy(rulesAsText(S.rules), "Copied. Send it to a colleague."),
  pasterules: () => { S.paste = !S.paste; draw(); app.querySelector("[data-paste]")?.focus(); },
  addrules: async () => {
    const found = rulesFromText(app.querySelector("[data-paste]").value).filter((n) => !S.rules.some((r) => r.about === n.about && r.text === n.text));
    if (!found.length) return toast("No new choices found in that text.");
    S.rules = [...found, ...S.rules].slice(0, 40); S.paste = false; await host.save("hd_rules", S.rules); draw(); toast(`${many(found.length, "choice")} added.`);
  },
  care: async (d) => {
    const g = S.goals.find((x) => x.name === d.a);
    if (g) g.active = !g.active; else S.goals.push({ id: crypto.randomUUID(), name: d.a, description: "", active: true });
    draw(); await host.saveGoals(S.goals);
  },
  newarea: () => { S.addArea = true; draw(); app.querySelector("[data-newarea]")?.focus(); },
  addgoal: async () => { S.goals.push({ id: crypto.randomUUID(), name: "", description: "", active: true }); draw(); },
};
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  try { await ACTS[el.dataset.act]?.(el.dataset); } catch (err) { console.error(err); toast("That didn't work. Try again."); }
});
document.addEventListener("input", (e) => {
  const d = e.target.dataset;
  if ("draft" in d) { current().prep.draft = e.target.value; saveRun(); }
  if (d.me) { toastBox.innerHTML = ""; }
  if ("find" in d) { S.find = e.target.value; const at = e.target.selectionStart; draw(); const el = app.querySelector("[data-find]"); el.focus(); el.setSelectionRange(at, at); }
});
document.addEventListener("change", async (e) => {
  const el = e.target; const d = el.dataset;
  if ("key" in d && el.id === "key") { S.settings.apiKey = el.value.trim(); S.keyIs = S.settings.apiKey ? "checking" : ""; await saveSettings(); draw();
    if (!S.settings.apiKey) return toast("Key removed.");
    const tried = S.settings.apiKey; const is = await host.checkKey(tried);
    if (S.settings.apiKey === tried) { S.keyIs = is; if (!S.busy) draw(); } }
  if (d.set) { S.settings[d.set] = el.checked; await saveSettings(); if (d.set === "weekly" && el.checked) { await saveCopy(true); draw(); } }
  if (d.me && !el.closest(".askme")) { S.me[d.me] = el.value.trim(); await host.save("hd_me", S.me); }
  if (d.ev) { const t = ending(current()); t.event[d.ev] = el.value; if (d.ev === "date") { t.event.endDate = ""; t.event.guessed = false; t.event.declared = true; } else t.event.endTime = ""; await saveRun(); }
  if ("copyfile" in d && el.files[0]) {
    const was = { kept: S.kept, old: S.old, rules: S.rules, goals: S.goals };
    const put = async (l) => { Object.assign(S, l); await Promise.all([saveKept(), host.saveSessions(S.old), host.save("hd_rules", S.rules), host.saveGoals(S.goals)]); draw(); };
    try {
      const { added, choices, ...l } = mergeBackup(await el.files[0].text(), { ...was, run: S.run });
      if (!added && !choices) return toast("Everything in this copy is here already.");
      await put(l); toast(`${many(added, "thing")} back, under Kept.`, () => put(was));
    } catch (err) { toast(err.message); }
  }
  if (d.step) { current().prep.steps[d.step].done = el.checked; await saveRun(); }
  if (d.goal) { S.goals[d.goal][d.f] = d.f === "active" ? el.checked : el.value.trim(); await host.saveGoals(S.goals.filter((g) => g.name)); }
  if ("date" in d) { S.date = el.value && new Date(`${el.value}T09:00`) > Date.now() ? el.value : null; draw(); }
  if ("newarea" in d) {
    const name = el.value.trim(); S.addArea = false;
    if (name) { const g = S.goals.find((x) => x.name.toLowerCase() === name.toLowerCase()); if (g) g.active = true; else S.goals.push({ id: crypto.randomUUID(), name, description: "", active: true }); await host.saveGoals(S.goals); }
    draw();
  }
  if ("area" in d) { // a corrected area is remembered with the websites it was about
    const m = current(); m.topic = el.value;
    const hosts = [...new Set(m.tabs.map((t) => hostOf(t.url)))];
    for (const g of S.goals) g.description = (g.description ?? "").split(" ").filter((w) => !hosts.includes(w)).join(" ");
    let g = S.goals.find((x) => x.name === el.value); if (!g) S.goals.push((g = { id: crypto.randomUUID(), name: el.value, description: "", active: false }));
    g.description = `${g.description} ${hosts.join(" ")}`.trim();
    draw(); toast(`Remembered: ${hosts.length === 1 ? hosts[0] : `these ${hosts.length} sites`} ${hosts.length === 1 ? "belongs" : "belong"} to ${el.value}.`); await host.saveGoals(S.goals); await saveRun();
  }
  if (d.move && el.value) {
    const id = Number(d.move); let tab;
    for (const list of [S.run.unsure, S.run.canGo, ...S.run.matters.map((m) => m.tabs)]) { const i = list.findIndex((t) => t.id === id); if (i >= 0) { [tab] = list.splice(i, 1); break; } }
    const to = S.run.matters.find((m) => m.id === el.value);
    if (to) { to.tabs.push(tab); if (to.prep) { to.prep = null; to.status = "waiting"; } }
    else (el.value === "go" ? S.run.canGo : S.run.unsure).push(el.value === "go" ? { ...tab, reason: "You said so" } : tab);
    const from = current();
    if (from && !from.tabs.length) S.openId = null;
    else if (from?.prep?.options) from.prep.options = from.prep.options.filter((o) => o.tabId !== id);
    S.run.matters = S.run.matters.filter((m) => m.tabs.length);
    draw(); await saveRun();
    if (to && canAsk() && S.settings.prepareAll) prepareOne(to);
  }
});

/* ---------- start ---------- */
async function start() {
  const [settings, run, kept, rules, goals, old, me, copiedAt] = await Promise.all([host.load("hd_settings", {}), host.load("hd_run", null), host.load("hd_kept", []), host.load("hd_rules", []), host.getGoals(), host.getSessions(), host.load("hd_me", host.sample ? { first: "Alex", last: "Sample", email: "alex@sample.example" } : {}), host.load("hd_copied", 0)]);
  Object.assign(S, { settings: { ...DEFAULTS, ...settings }, run, kept, rules, goals, old, me, copiedAt });
  for (const m of S.run?.matters ?? []) if (m.status === "reading" || m.status === "thinking") m.status = "waiting";
  [S.small] = await Promise.all([host.smallState(), count()]);
  const seen = await host.noticed();
  if (seen) S.noticed = seen;
  draw();
  if (S.settings.weekly && Date.now() - S.copiedAt > WEEK) saveCopy(true).catch(console.warn);
  host.onTabsChanged(async () => { if (!S.run && S.view === "now" && !S.busy) { await count(); draw(); } });
  if (query.has("play")) {
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); setTimeout(() => { if (!S.run && !S.busy) find(); }, 1100); } }, { threshold: 0.35 });
    io.observe(document.querySelector(".btn.main"));
  }
}
start();
