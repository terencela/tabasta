// A copy of everything Tabasta keeps, as one file the person owns. The Claude key is never in it.
export const WEEK = 7 * 864e5;
const PARTS = { hd_kept: "kept", hd_rules: "rules", ttw_goals: "areas", ttw_sessions: "older" };
export const PART_KEYS = Object.keys(PARTS);
export function makeBackup(store, now = new Date()) {
  const out = { tabasta: 1, savedAt: now.toISOString() };
  for (const [key, name] of Object.entries(PARTS)) out[name] = Array.isArray(store[key]) ? store[key] : [];
  // Open things count too: if the browser loses everything, their tabs are in here as well.
  const run = store.hd_run;
  out.open = run ? [...(run.matters ?? []), ...(run.next ?? [])] : [];
  return out;
}
export const worthSaving = (b) => b.kept.length + b.older.length + b.open.length > 0;
export const backupName = (now = new Date()) => `tabasta-copy-${now.toLocaleDateString("sv")}.json`;

const web = (u) => typeof u === "string" && /^https?:\/\//i.test(u);
const text = (s, n = 400) => String(s ?? "").slice(0, n);
const arr = (x) => (Array.isArray(x) ? x : []);
const tabsOf = (list) => arr(list).filter((t) => web(t?.url)).map((t, i) => ({ id: Number(t.id ?? t.tabId) || -1 - i, url: t.url, title: text(t.title || t.url), icon: /^data:image\//.test(t.icon ?? "") ? t.icon : "", pinned: false, excerpt: text(t.excerpt, 1300) }));
/** A file can come from anywhere. Only known parts with web addresses get in, and nothing here is replaced or deleted. */
export function mergeBackup(raw, have) {
  let b;
  try { b = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { b = null; }
  // Copies from before the new name say "halfdone". They still open.
  if (b?.tabasta !== 1 && b?.halfdone !== 1) throw new Error("This isn't a copy made by Tabasta.");
  const ids = new Set([...have.kept, ...arr(have.run?.matters), ...arr(have.run?.next)].map((k) => k.id));
  const fresh = (list) => arr(list).filter((k) => typeof k?.id === "string" && !ids.has(k.id) && ids.add(k.id));
  const states = ["done", "later", "gone", "saved"];
  const entry = (k, state) => ({ id: k.id, title: text(k.title, 90), kind: ["choose", "reply", "read", "do"].includes(k.kind) ? k.kind : "do", topic: text(k.topic, 40), tabs: tabsOf(k.tabs), status: k.prep ? "ready" : "plain", prep: k.prep && typeof k.prep === "object" ? k.prep : null, state, closedAt: Number(k.closedAt) || Date.parse(b.savedAt) || Date.now(), due: state === "later" ? Number(k.due) || null : null });
  const kept = [...fresh(b.kept).map((k) => entry(k, states.includes(k.state) ? k.state : "saved")), ...fresh(b.open).map((k) => entry(k, "saved"))].filter((k) => k.tabs.length);
  const old = arr(b.older).filter((s) => typeof s?.id === "string" && !have.old.some((o) => o.id === s.id)).map((s) => ({ ...s, title: text(s.title, 90), summary: text(s.summary), tabs: tabsOf(s.tabs).map((t) => ({ ...t, tabId: t.id })) })).filter((s) => s.tabs.length);
  const rules = arr(b.rules).filter((r) => r?.about && r?.text && !have.rules.some((o) => o.about === r.about)).map((r) => ({ id: crypto.randomUUID(), about: text(r.about, 200), text: text(r.text, 80) }));
  const goals = arr(b.areas).filter((g) => g?.name && !have.goals.some((o) => o.name.toLowerCase() === String(g.name).toLowerCase())).map((g) => ({ id: crypto.randomUUID(), name: text(g.name, 24), description: text(g.description), active: Boolean(g.active) }));
  return { added: kept.length + old.length, choices: rules.length + goals.length, kept: [...have.kept, ...kept].sort((a, c) => c.closedAt - a.closedAt), old: [...have.old, ...old], rules: [...have.rules, ...rules].slice(0, 40), goals: [...have.goals, ...goals] };
}
