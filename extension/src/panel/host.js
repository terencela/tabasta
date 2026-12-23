// Everything that touches the browser. demo.js offers the same functions with sample tabs.
import { api } from "../lib/api.js";
import { hostOf, iconOf, isPrivateUrl, isSavableUrl, sameSpot, siteOf } from "../lib/urls.js";
import { getGoals, getSessions, saveGoals, deleteSession } from "../lib/storage.js";
import { PREP_SCHEMAS, PREP_SYSTEM, SORT_SCHEMA, SORT_SYSTEM, prepPrompt, sortPrompt } from "../lib/matters.js";

import { fillForm } from "../content/fill-form.js";
import { smallGet, smallPrepare, smallSort, smallState } from "../lib/small.js";

export const sample = false;
export { smallGet, smallState };
export { getGoals, saveGoals, getSessions, deleteSession };

export async function load(key, fallback) {
  return (await api.storage.local.get(key))[key] ?? fallback;
}
export const save = (key, value) => api.storage.local.set({ [key]: value });

export async function tabs(allWindows) {
  const raw = await api.tabs.query(allWindows ? {} : { currentWindow: true });
  return raw
    .filter((t) => isSavableUrl(t.url) && !t.incognito)
    .map((t) => ({
      id: t.id,
      url: t.url,
      title: t.title || t.url,
      icon: iconOf(t),
      pinned: t.pinned,
      daysUntouched: t.lastAccessed ? Math.floor((Date.now() - t.lastAccessed) / 86_400_000) : 0,
    }));
}

const may = (url) => (siteOf(url) ? api.permissions.contains({ origins: [siteOf(url)] }).catch(() => false) : false);
/** Asks the browser for access to exactly these sites. Must run inside a click. */
export async function allow(list) {
  const origins = [...new Set(list.map((t) => siteOf(t.url)).filter(Boolean))];
  if (!origins.length) return true;
  return api.permissions.request({ origins }).catch(() => false);
}
const granted = async () => ((await api.permissions.getAll()).origins ?? []).filter((o) => !o.startsWith("https://api.anthropic.com"));
export const siteCount = async () => (await granted()).length;
export async function dropSites() {
  const origins = await granted();
  if (origins.length) await api.permissions.remove({ origins });
}

/** The tab may have moved on since we looked. Only act on it when it still shows the same page. */
async function live(tab) {
  const same = (t) => t && sameSpot(t.url ?? "") === sameSpot(tab.url);
  const byId = await api.tabs.get(tab.id).catch(() => null);
  if (same(byId)) return byId;
  return (await api.tabs.query({})).find(same) ?? null;
}

async function wake(id) {
  await api.tabs.reload(id);
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 300));
    const t = await api.tabs.get(id).catch(() => null);
    if (!t || t.status === "complete") return;
  }
}

export async function read(tab) {
  const page = { id: tab.id, title: tab.title, text: "", cut: false };
  try {
    const t = await live(tab);
    if (!t) return page;
    if (t.discarded) await wake(t.id);
    const [res] = await api.scripting.executeScript({ target: { tabId: t.id }, files: ["src/content/extract-content.js"] });
    return { ...page, text: res?.result?.text ?? "", cut: Boolean(res?.result?.cut), excerpt: res?.result?.excerpt ?? "", event: res?.result?.event ?? null, form: Boolean(res?.result?.form) };
  } catch {
    return page; // PDFs and protected pages. The answer says what could not be read.
  }
}

/** Types the person's own details into the form in this tab. They look it over and press the button themselves. */
export async function fill(tab, me, allowedHosts = []) {
  // The person may have clicked on to the form already, so the tab counts even when its address has changed.
  let t = (await api.tabs.get(tab.id).catch(() => null)) ?? (await live(tab));
  if (t && hostOf(t.url) !== hostOf(tab.url) && !(await api.tabs.query({ active: true })).some((x) => x.id === t.id)) t = await live(tab);
  if (!t) t = await api.tabs.create({ url: tab.url });
  if (isPrivateUrl(t.url, allowedHosts)) return { found: false, why: "private" };
  if (!(await allow([t]))) return { found: false, why: "no" };
  await focus({ ...tab, id: t.id, url: t.url });
  if (t.discarded || t.status !== "complete") for (let i = 0; i < 40 && (await api.tabs.get(t.id)).status !== "complete"; i++) await new Promise((r) => setTimeout(r, 250));
  const [res] = await api.scripting.executeScript({ target: { tabId: t.id }, func: fillForm, args: [me] });
  return res?.result ?? { found: false };
}

const halfTyped = () =>
  [...document.querySelectorAll("textarea, input:not([type=hidden]):not([type=search]):not([type=checkbox]):not([type=radio])")].some(
    (f) => f.value.trim() && f.value !== f.defaultValue,
  );

export async function close(list) {
  const closed = [];
  const kept = [];
  const ids = [];
  for (const tab of list) {
    const t = await live(tab);
    if (!t) {
      closed.push(tab); // already gone, the address is still kept
      continue;
    }
    if (t.pinned) {
      kept.push({ tab, why: "it is pinned" });
      continue;
    }
    if (!t.discarded) {
      if (!(await may(t.url))) {
        kept.push({ tab, why: "Halfdone can't check whether you typed something there" });
        continue;
      }
      const typed = await api.scripting.executeScript({ target: { tabId: t.id }, func: halfTyped }).then((r) => r[0]?.result, () => false);
      if (typed) {
        kept.push({ tab, why: "you typed something there" });
        continue;
      }
    }
    if (!ids.includes(t.id)) ids.push(t.id);
    closed.push(tab);
  }
  // Closing a window's last tab closes the window, so leave a fresh one behind.
  const all = await api.tabs.query({});
  for (const w of new Set(all.filter((t) => ids.includes(t.id)).map((t) => t.windowId))) {
    if (all.filter((t) => t.windowId === w).every((t) => ids.includes(t.id))) await api.tabs.create({ windowId: w });
  }
  if (ids.length) await api.tabs.remove(ids);
  return { closed, kept };
}

export async function reopen(list) {
  const out = [];
  for (const tab of list) {
    const t = (await live(tab)) ?? (await api.tabs.create({ url: tab.url, active: false }));
    out.push({ ...tab, oldId: tab.id, id: t.id });
  }
  return out;
}

/** Chrome can put tabs that belong together side by side, with a name and a colour. Safari can't. */
export const canGroup = Boolean(api?.tabs?.group && api.tabs.ungroup);
const COLORS = ["yellow", "blue", "green", "orange", "pink"];
/** Nothing is closed. Pinned tabs and groups the person made stay as they are. Returns where everything was. */
export async function groupTabs(matters) {
  const named = await api.permissions.request({ permissions: ["tabGroups"] }).catch(() => false); // must stay first, it needs the click
  const was = [];
  const sets = [];
  for (const m of matters) { // look at all of them first, because grouping moves tabs
    const found = [];
    for (const tab of m.tabs) {
      const t = await live(tab);
      if (t && !t.pinned && !(t.groupId > -1) && !was.some((w) => w.id === t.id)) { found.push(t); was.push({ id: t.id, index: t.index, windowId: t.windowId }); }
    }
    sets.push(found);
  }
  for (const [i, found] of sets.entries()) {
    for (const windowId of new Set(found.map((t) => t.windowId))) {
      const groupId = await api.tabs.group({ tabIds: found.filter((t) => t.windowId === windowId).map((t) => t.id), createProperties: { windowId } });
      if (named && api.tabGroups) await api.tabGroups.update(groupId, { title: matters[i].title.slice(0, 40), color: COLORS[i % COLORS.length] });
    }
  }
  return was;
}
export async function ungroupTabs(was) {
  const here = [];
  for (const w of was) if (await api.tabs.get(w.id).catch(() => null)) here.push(w);
  if (here.length) await api.tabs.ungroup(here.map((w) => w.id));
  for (const w of here.sort((a, b) => a.index - b.index)) await api.tabs.move(w.id, { windowId: w.windowId, index: w.index }).catch(() => {});
}

export async function focus(tab) {
  const t = (await live(tab)) ?? (await api.tabs.create({ url: tab.url }));
  await api.tabs.update(t.id, { active: true });
  await api.windows.update(t.windowId, { focused: true });
}

const fresh = (m) => Date.now() - m.at < 7 * 864e5; // the list deletes itself after 7 days, see background.js
/** Every message that leaves this computer is written down first, word for word. */
async function writeDown(what, text) {
  const list = await load("hd_sent", []);
  await save("hd_sent", [{ at: Date.now(), what, text }, ...list.filter(fresh)].slice(0, 40));
}
let line = Promise.resolve(); // one at a time, so two messages never overwrite each other
async function ask({ what, ...args }) {
  await (line = line.then(() => writeDown(what, `${args.system}\n\n${args.prompt}`)));
  const { askJSON } = await import("../vendor/claude.js");
  return askJSON(args);
}
// Without a key, the AI inside Chrome does the thinking. Nothing is written down then, because nothing leaves.
export const sort = (apiKey, tabList, goals) => !apiKey ? smallSort(tabList, goals) : ask({ what: `Names and addresses of ${tabList.length} tabs`, apiKey, system: SORT_SYSTEM, prompt: sortPrompt(tabList, goals), schema: SORT_SCHEMA, effort: "low" });
export const prepare = (apiKey, matter, pages, rules, answer) =>
  !apiKey ? smallPrepare(matter, pages, rules, answer) : ask({ what: `Text of ${pages.length === 1 ? "1 page" : `${pages.length} pages`} for "${matter.title}"`, apiKey, system: PREP_SYSTEM[matter.kind], prompt: prepPrompt(matter, pages, rules, answer), schema: PREP_SCHEMAS[matter.kind], effort: "medium" });

export const checkKey = async (key) => (await import("../vendor/claude.js")).checkKey(key);

export const noticed = () => api.runtime.sendMessage({ type: "NOTICED" }).catch(() => null);
export const openWide = () => api.tabs.create({ url: api.runtime.getURL("src/panel/panel.html?wide") });
export const onTabsChanged = (fn) => {
  api.tabs.onCreated.addListener(fn);
  api.tabs.onRemoved.addListener(fn);
};
export const loadAll = (keys) => api.storage.local.get(keys);
export const saveSessions = (list) => save("ttw_sessions", list);
