// Sample tabs for trying Halfdone without a key and for the website. All names and prices are made up.
import { PEOPLE } from "./people.js";
import { dayIn } from "../lib/event.js";
let n = 100;
const T = (title, url, daysUntouched = 0) => ({ id: n++, title, url: `https://${url}`, icon: "", pinned: false, daysUntouched });

const hotels = [
  ["Casa do Limoeiro", "168 francs", "Quiet courtyard", "Until 2 days before", "12 min walk"],
  ["Pátio da Graça", "149 francs", "Street side", "Not refundable", "18 min walk"],
  ["Hotel Miradouro Sul", "214 francs", "Quiet, top floor", "Until 1 day before", "6 min walk"],
  ["Vila Azulejo", "181 francs", "Bar next door", "Until 7 days before", "9 min walk"],
  ["Estrela Rooms", "122 francs", "Tram line in front", "Not refundable", "25 min walk"],
  ["Alfama Terrace House", "195 francs", "Quiet lane", "Until 3 days before", "8 min walk"],
  ["Hotel Rio Tejo", "159 francs", "Main road", "Until 2 days before", "20 min walk"],
  ["Quinta da Bica", "", "Quiet garden", "Until 5 days before", "14 min walk"],
];
const hotelTabs = hotels.map(([name], i) => T(`${name}, Lisbon`, `stay${i + 1}.example/lisbon`, i));
const guide = T("Where to stay in Lisbon: a guide by area", "cityguide.example/lisbon");
const landlord = [T("Heating costs 2026: please reply by Friday", "tenant.example/messages/heating"), T("How heating costs are split between tenants", "renting.example/heating-costs")];
const reads = [
  T("What 40 support teams learned from their first AI year", "servicepaper.example/ai-year", 9), T("When customers want a person, not a bot", "phoneandchat.example/person", 12),
  T("Measuring support quality beyond speed", "goodservice.example/quality", 14), T("A small shop's guide to automatic replies", "shopkeeper.example/replies", 15),
  T("Why handovers fail", "servicepaper.example/handovers", 17), T("Training a support team to work with AI", "teamnotes.example/training", 21),
];
const catering = [T("Summer party offer, Grün & Gut Catering", "gruenundgut.example/offer"), T("Offer 1182: buffet for 60 guests", "tafelrunde.example/offer-1182"), T("Your quote, Food Truck Kollektiv", "foodtruck.example/quote")];
const run = [T("Zurich half marathon: registration", "zurichhalf.example/register"), T("Half marathon start blocks and times", "zurichhalf.example/start-blocks")];
const go = [
  ...hotelTabs.slice(0, 3).map((t) => ({ ...t, id: n++, reason: "Open twice" })),
  ...["lisbon hotel quiet", "half marathon zurich 2027", "heating costs who pays", "catering 60 people price"].map((q) => ({ ...T(`${q}, search`, `search.example/?q=${encodeURIComponent(q)}`), reason: "Search results" })),
  { ...T("Order confirmed, thank you", "bookshop.example/thanks"), reason: "Already done" }, { ...T("Parcel delivered", "parcel.example/track"), reason: "Already done" },
  { ...T("News front page", "dailynews.example"), reason: "Home page" }, { ...T("Weather for last weekend", "weather.example/zurich"), reason: "In the past" },
  { ...T("Train times, last Tuesday", "trains.example/tuesday"), reason: "In the past" }, { ...T("Shoe size chart", "shoes.example/sizes"), reason: "Looked up already" },
];
const unsure = [T("Oak shelf, 120 cm", "furniture.example/oak-shelf"), T("Untitled document", "docs.example/untitled"), T("Pasta with lemon and peas", "kitchen.example/lemon-pasta")];
const locked = [T("Inbox", "mail.example"), T("E-banking", "ebanking.example"), T("Patient portal", "patient.example"), T("Sign in", "login.example"), T("Account overview", "account.example")];
let open = [...hotelTabs, guide, ...landlord, ...reads, ...catering, ...run, ...go, ...unsure, ...locked];

// ?who=student or ?who=curious shows another person's tabs, from people.js.
const other = PEOPLE[new URLSearchParams(globalThis.location?.search ?? "").get("who")];
const who = other?.go && {
  groups: other.groups.map((g) => ({ ...g, open: g.tabs.map(([title, url]) => T(title, url)) })),
  go: other.go.map(([title, url, reason]) => ({ ...T(title, url), reason })),
};
if (who) open = [...who.groups.flatMap((g) => g.open), ...who.go, ...[...other.unsure, ...other.own].map(([title, url]) => T(title, url))];
const factsOf = (g, i) => g.tabs[i].slice(2).map((value, c) => ({ label: g.labels[c], value: value ?? "Not on the page", quote: value && `${g.labels[c]}: ${value}` }));
function prepareOther(matter, answer) {
  const g = who.groups.find((x) => x.open.some((t) => t.id === matter.tabs[0].id));
  const points = g.points?.map(([i, text]) => ({ text, tabId: g.open[i].id, quote: text }));
  if (g.kind === "reply") return { ...structuredClone(g.reply), usedRules: [] };
  if (g.kind === "read") return { gist: g.gist, points, next: [...g.next], usedRules: [] };
  if (g.kind === "do") return { gist: g.gist, steps: points, usedRules: [] };
  const [best, pickReason] = g.pick[answer] ?? g.pick[""];
  const order = [best, ...g.tabs.keys()].filter((i, at, all) => all.indexOf(i) === at);
  return { labels: g.labels, options: order.map((i) => ({ tabId: g.open[i].id, name: g.tabs[i][0].replace(/, (used|room 212|voice for.*|talking.*|natural.*|speech.*)$/, ""), cells: factsOf(g, i) })), pickTabId: g.open[best].id, pickReason, question: g.question, answers: Object.keys(g.pick).filter(Boolean), missing: "", usedRules: [] };
}

const labels = ["Price a night", "Noise", "Cancel for free", "To the centre"];
const options = (order) => order.map((i) => {
  const [name, ...v] = hotels[i];
  return { tabId: hotelTabs[i].id, name, cells: v.map((value, c) => ({ label: labels[c], value: value || "Not on the page", quote: value && `${labels[c]}: ${value}` })) };
});
const pick = {
  "": [[0, 5, 2, 3, 6, 1, 7, 4], 0, "It is quiet and 27 francs cheaper than the Terrace House. You walk 4 minutes more."],
  Price: [[4, 1, 6, 0, 3, 5, 2, 7], 6, "The cheapest one you can still cancel. It is on a main road, 20 minutes from the centre."],
  "Quiet nights": [[5, 0, 2, 7, 3, 6, 1, 4], 5, "It is in a quiet lane, 8 minutes from the centre. It costs 27 francs more than Casa do Limoeiro."],
  "Close to the centre": [[2, 5, 3, 0, 7, 6, 1, 4], 2, "Only 6 minutes on foot, and quiet. It is the most expensive of the eight."],
};
const chooseHotel = (answer) => {
  const [order, best, pickReason] = pick[answer] ?? pick[""];
  return { labels, options: options(order), pickTabId: hotelTabs[best].id, pickReason, question: "What matters most to you?", answers: ["Price", "Quiet nights", "Close to the centre"], missing: "Quinta da Bica doesn't show a price.", usedRules: [] };
};
const food = [["Grün & Gut", "2,940 francs", "Included", "Yes, 3 dishes"], ["Tafelrunde", "2,580 francs", "Not included", "Yes, 1 dish"], ["Food Truck Kollektiv", "2,250 francs", "Not needed", "On request"]];
const foodLabels = ["For 60 guests", "Staff", "Vegan"];
const chooseFood = (answer) => {
  const best = answer === "Lowest price" ? 2 : 0;
  return { labels: foodLabels, options: [best, ...[0, 1, 2].filter((i) => i !== best)].map((i) => ({ tabId: catering[i].id, name: food[i][0], cells: food[i].slice(1).map((value, c) => ({ label: foodLabels[c], value, quote: `${foodLabels[c]}: ${value}` })) })), pickTabId: catering[best].id, pickReason: best ? "690 francs less than Grün & Gut. Guests queue at the truck, and vegan food must be ordered first." : "Staff is included and there are three vegan dishes. It costs 360 francs more than Tafelrunde.", question: "What matters more here?", answers: ["Less work", "Lowest price"], missing: "", usedRules: [] };
};
const readPoints = [
  [0, "Teams that started with one type of question were happier than teams that automated everything."], [1, "People accept a bot for order status. For complaints they want a person."],
  [4, "Most handovers fail because the customer has to explain everything again."], [2, "Count solved problems, and ask a week later. Fast answers alone say little."],
];
const runSteps = [[0, "Register by 31 January. After that it costs 20 francs more."], [1, "Choose your start block. For a time around 2 hours, that is block C."], [0, "Upload a photo for the start number."]];
const answers = {
  landlord: { to: "your landlord", theyWant: "They want to know by Friday if you accept the heating bill of 412 francs.", draft: "Hello\n\nThank you for the heating bill for 2026.\n\nBefore I accept the 412 francs, could you please send me the statement that shows how the costs were split between the flats? I moved in on [date], so I would like to check that only my months are included.\n\nOnce I have it, I will answer within a few days.\n\nKind regards\n[your name]", fillIn: ["When did you move in?", "Which name should be at the end?"], usedRules: [] },
  read: { gist: "Start small. Let AI answer the simple questions, and pass everything else to a person with the full story.", points: readPoints.map(([i, text]) => ({ text, tabId: reads[i].id, quote: text })), next: ["List the three questions your customers ask most.", "Try automatic replies on one of them for a month."], usedRules: [] },
  run: { gist: "You are not registered yet. Three steps are left.", steps: runSteps.map(([i, text]) => ({ text, tabId: run[i].id, quote: text })), usedRules: [] },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const box = new Map();

export const sample = true;
export const load = async (key, fallback) => structuredClone(box.get(key) ?? fallback);
export const save = async (key, value) => void box.set(key, structuredClone(value));
export const tabs = async () => structuredClone(open);
export async function read(tab) {
  await wait(110 + (tab.id % 5) * 45);
  const h = hotelTabs.findIndex((t) => t.id === tab.id);
  const f = catering.findIndex((t) => t.id === tab.id);
  let text = `${tab.title}. Sample page.`;
  if (h >= 0) text += hotels[h].slice(1).map((v, i) => ` ${labels[i]}: ${v || "on request"}.`).join("");
  if (f >= 0) text += food[f].slice(1).map((v, i) => ` ${foodLabels[i]}: ${v}.`).join("");
  for (const [i, t] of readPoints) if (reads[i].id === tab.id) text += ` ${t}`;
  for (const [i, t] of runSteps) if (run[i].id === tab.id) text += ` ${t}`;
  for (const g of who?.groups ?? []) {
    const i = g.open.findIndex((t) => t.id === tab.id);
    if (i >= 0 && g.labels) text += factsOf(g, i).map((c) => ` ${c.quote ?? ""}.`).join("");
    if (i >= 0) for (const [at, t] of g.points ?? []) if (at === i) text += ` ${t}`;
  }
  const on = tab.id === run[0].id ? ["Zurich half marathon", "25 April", "Zurich"] : who?.groups.flatMap((g) => (g.labels?.[0] === "Date" ? g.open.map((t, i) => [t.title, g.tabs[i][2], t.url.includes("berlin") ? "Berlin" : "Zurich", t.id]) : [])).find((e) => e[3] === tab.id);
  return { id: tab.id, title: tab.title, text, cut: false, excerpt: text, event: on ? { name: on[0], start: dayIn(on[1].replace(/ and \d+/, "")).date, place: on[2] } : null, form: Boolean(on) };
}
const wrote = async (what, text) => save("hd_sent", [{ at: Date.now(), what, text }, ...(await load("hd_sent", []))]);
export async function sort(_key, list) {
  await wrote(`Names and addresses of ${list.length} tabs`, `Open tabs:\n${list.map((t) => `${t.title}, ${t.url.replace("https://", "")}`).join("\n")}`);
  await wait(1300);
  const ids = (l) => l.map((t) => t.id);
  if (who) return { matters: who.groups.map((g) => ({ title: g.title, kind: g.kind, topic: g.topic, tabIds: ids(g.open) })), canGo: who.go.map((t) => ({ tabId: t.id, reason: t.reason })) };
  return {
    matters: [
      { title: "Choose a hotel for Lisbon", kind: "choose", topic: "Travel", tabIds: ids([...hotelTabs, guide]) }, { title: "Answer the landlord about heating", kind: "reply", topic: "Home", tabIds: ids(landlord) },
      { title: "Pick a caterer for the summer party", kind: "choose", topic: "Work", tabIds: ids(catering) }, { title: "Read up on AI in customer support", kind: "read", topic: "Learning", tabIds: ids(reads) },
      { title: "Register for the half marathon", kind: "do", topic: "Fun", tabIds: ids(run) },
    ],
    canGo: go.map((t) => ({ tabId: t.id, reason: t.reason })),
  };
}
export async function prepare(_key, matter, pages, _rules, prompt) {
  await wrote(`Text of ${pages.length} pages for "${matter.title}"`, pages.map((p) => `${p.title}\n${p.text}`).join("\n\n"));
  await wait(900 + matter.tabs.length * 60);
  const answer = prompt?.match(/Answer: (.+)\.$/)?.[1] ?? "";
  if (who) return prepareOther(matter, answer);
  if (matter.kind === "reply") return structuredClone(answers.landlord);
  if (matter.kind === "read") return structuredClone(answers.read);
  if (matter.kind === "do") return structuredClone(answers.run);
  return matter.tabs.some((t) => catering.some((c) => c.id === t.id)) ? chooseFood(answer) : chooseHotel(answer);
}
export async function close(list) {
  const ids = new Set(list.map((t) => t.id));
  open = open.filter((t) => !ids.has(t.id));
  return { closed: list, kept: [] };
}
export async function reopen(list) {
  for (const t of list) if (!open.some((o) => o.id === t.id)) open.push(t);
  return list.map((t) => ({ ...t, oldId: t.id }));
}
export const focus = async () => {};
export const fill = async (_tab, me) => { await wait(500); return { found: true, filled: [["First name", me.first], ["Last name", me.last], ["Email", me.email], ["Company", me.company]].filter((f) => f[1]).map((f) => f[0]), left: ['tick "I accept the terms"'] }; };
export const loadAll = async () => ({});
export const canGroup = false; // sample tabs have no tab bar
export const getGoals = async () => [];
export const saveGoals = async () => {};
export const getSessions = async () => [];
export const deleteSession = async () => {};
export const smallState = async () => "no";
export const smallGet = async () => {};
export const checkKey = async () => "ok";
export const allow = async () => true;
export const siteCount = async () => 0;
export const dropSites = async () => {};
export const noticed = async () => null;
export const openWide = () => {};
export const onTabsChanged = () => {};
export const saveSessions = async () => {};
