import { api } from "./lib/api.js";
import { saveCurrentSession, updateBadge } from "./lib/session.js";
import { getGoals } from "./lib/storage.js";
import { alike, firstLook, fridayNote } from "./lib/matters.js";
import { iconOf, isSavableUrl } from "./lib/urls.js";

const get = async (key, fallback) => (await api.storage.local.get(key))[key] ?? fallback;
const PANEL = "src/panel/panel.html";

// Chrome shows the panel beside the page. Safari has no side panel, so it opens as a page.
if (api.sidePanel?.setPanelBehavior) api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.warn);
else api.action.onClicked.addListener(() => openPage());

async function openPage() {
  const url = api.runtime.getURL(PANEL);
  const open = (await api.tabs.query({})).find((t) => t.url?.startsWith(url));
  if (open) {
    await api.tabs.update(open.id, { active: true });
    await api.windows.update(open.windowId, { focused: true });
  } else await api.tabs.create({ url: `${url}?wide` });
}

/** Three or more pages about the same thing, opened lately. Works on titles, on this computer. */
async function findAlike() {
  const settings = await get("hd_settings", {});
  if (settings.speakUp === false) return null;
  const raw = await api.tabs.query({ lastFocusedWindow: true });
  const tabs = raw
    .filter((t) => isSavableUrl(t.url) && !t.incognito && !t.pinned)
    .map((t) => ({ id: t.id, url: t.url, title: t.title ?? "", icon: iconOf(t), pinned: false }));
  return alike(firstLook(tabs, settings.allowedHosts ?? []).open, 3);
}

async function speakUp() {
  const today = new Date().toDateString();
  const group = await findAlike();
  if (!group || (await get("hd_spoke", "")) === today) return;
  const known = await get("hd_spoke_about", []);
  if (known.includes(group.label)) return;
  await api.storage.local.set({ hd_spoke: today, hd_spoke_about: [group.label, ...known].slice(0, 50) });
  notify("alike", `${group.tabs.length} pages about ${group.label}`, "Looks like one decision. Halfdone can do the first half.");
}

async function bringBack() {
  const kept = await get("hd_kept", []);
  const told = await get("hd_told", []);
  const due = kept.filter((k) => k.state === "later" && k.due <= Date.now() && !told.includes(k.id));
  for (const k of due) notify(`back-${k.id}`, k.title, "Back today, as you asked. Your first half is still there.");
  if (due.length) await api.storage.local.set({ hd_told: [...due.map((k) => k.id), ...told].slice(0, 200) });
}

async function friday() {
  if ((await get("hd_settings", {})).friday === false) return;
  const note = fridayNote(await get("hd_run", null), (await api.tabs.query({})).filter((t) => isSavableUrl(t.url) && !t.incognito).length, await get("hd_friday", ""));
  if (!note) return;
  await api.storage.local.set({ hd_friday: new Date().toDateString() });
  notify("friday", note.title, note.message);
}

function notify(id, title, message) {
  api.notifications?.create(id, { type: "basic", iconUrl: api.runtime.getURL("icons/icon128.png"), title, message });
}
api.notifications?.onClicked.addListener(async (id) => {
  api.notifications.clear(id);
  await openPage();
});

let settled;
const changed = () => {
  updateBadge();
  clearTimeout(settled);
  settled = setTimeout(() => speakUp().catch(console.warn), 4000); // only once the person stops opening pages
};
api.runtime.onInstalled.addListener((d) => { updateBadge(); if (d.reason === "install") openPage().catch(console.warn); });
api.tabs.onCreated.addListener(() => updateBadge());
api.tabs.onRemoved.addListener(() => updateBadge());
api.tabs.onUpdated.addListener((_, info) => info.status === "complete" && changed());
api.windows.onFocusChanged.addListener(() => updateBadge());
api.alarms.create("back", { periodInMinutes: 5 });
api.alarms.onAlarm.addListener(() => { bringBack().catch(console.warn); friday().catch(console.warn); forgetSent().catch(console.warn); });
/** The list of sent messages deletes itself after 7 days. */
async function forgetSent() {
  const { hd_sent = [] } = await api.storage.local.get("hd_sent");
  const left = hd_sent.filter((m) => Date.now() - m.at < 7 * 864e5);
  if (left.length < hd_sent.length) await api.storage.local.set({ hd_sent: left });
}

api.commands.onCommand.addListener(async (command) => {
  if (command !== "save-session") return;
  try {
    await saveCurrentSession({ closeTabs: false });
    await api.action.setBadgeText({ text: "✓" });
    setTimeout(updateBadge, 1500);
  } catch (err) {
    console.error("[Halfdone] keeping tabs failed", err);
  }
});

api.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type !== "NOTICED") return false;
  findAlike().then(reply, () => reply(null));
  return true;
});

getGoals().catch(console.warn);
updateBadge();
bringBack().catch(console.warn);
friday().catch(console.warn);
