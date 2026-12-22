import test from "node:test";
import assert from "node:assert/strict";
import { alike, asText, backOn, checkQuotes, firstLook, settle, sortLocally, sortPrompt, newMatter } from "../extension/src/lib/matters.js";
import { isPrivateUrl } from "../extension/src/lib/urls.js";

const tab = (id, title, url = `https://site${id}.example/a`) => ({ id, title, url });

test("private pages never reach sorting", () => {
  const urls = ["https://mail.google.com/mail/u/0", "https://www.ubs.com/ch", "https://ebanking.zkb.ch", "https://shop.example/checkout/pay", "https://www.doctolib.ch/x", "https://web.whatsapp.com/", "https://login.live.com/"];
  const look = firstLook([...urls.map((u, i) => tab(i, "x", u)), tab(99, "Lisbon", "https://hotel.example/lisbon")]);
  assert.equal(look.locked.length, urls.length);
  assert.deepEqual(look.open.map((t) => t.id), [99]);
  assert.equal(isPrivateUrl("https://mail.google.com/mail", ["mail.google.com"]), false);
});
test("ordinary pages are not mistaken for private ones", () => {
  for (const u of ["https://en.wikipedia.org/wiki/Bank", "https://www.booking.com/hotel/pt/x.html", "https://github.com/a/b", "https://www.nytimes.com/2026/health/story", "https://idealista.pt/x"]) assert.equal(isPrivateUrl(u), false, u);
});
test("addresses are sent without their private endings", () => {
  const p = sortPrompt([tab(1, "Offer", "https://a.example/offer?token=SECRET#me")]);
  assert.ok(!p.includes("SECRET") && !p.includes("#me"));
});
test("same page twice is found, even with tracking added", () => {
  const look = firstLook([tab(1, "A", "https://a.example/x?utm_source=q"), tab(2, "A", "https://a.example/x#top"), tab(3, "B", "https://a.example/y")]);
  assert.deepEqual(look.canGo.map((t) => t.id), [2]);
});
test("no tab is lost, doubled or invented, and never more than five matters", () => {
  const tabs = Array.from({ length: 20 }, (_, i) => tab(i, `t${i}`));
  const m = (i) => ({ title: `m${i}`, kind: i === 1 ? "nonsense" : "do", tabIds: [i, i + 1, 777] });
  const s = settle({ matters: [0, 1, 2, 3, 4, 5, 6, 7].map(m), canGo: [{ tabId: 0, reason: "x" }, { tabId: 19, reason: "home" }] }, tabs);
  assert.equal(s.matters.length, 5);
  assert.ok(s.next.length > 0);
  const ids = [...s.matters.flatMap((x) => x.tabs), ...s.next.flatMap((x) => x.tabs), ...s.canGo, ...s.unsure].map((t) => t.id).sort((a, b) => a - b);
  assert.deepEqual(ids, tabs.map((t) => t.id));
});
test("facts are looked up in the page they are said to come from", () => {
  const pages = [{ id: 1, text: "A room costs  CHF 168\nper night." }, { id: 2, text: "Nothing here" }];
  const opt = (tabId, quote) => ({ tabId, name: "n", cells: [{ label: "Price", value: "168", quote }] });
  const p = checkQuotes({ options: [opt(1, "costs CHF 168 per night"), opt(2, "costs CHF 168 per night"), opt(5, "x")], pickTabId: 5 }, "choose", pages);
  assert.deepEqual(p.options.map((o) => o.cells[0].found), [true, false]);
  assert.equal(p.pickTabId, 1);
});
test("notices three pages about one thing", () => {
  const g = alike([tab(1, "Quiet hotels in Lisbon"), tab(2, "Hotel Miradouro, Lisbon"), tab(3, "Lisbon hotel with garden"), tab(4, "Tax form")]);
  assert.equal(g.tabs.length, 3);
  assert.match(g.label, /Lisbon/);
  assert.equal(alike([tab(1, "One thing"), tab(2, "Other stuff")]), null);
});
test("sorting without Claude keeps every tab", () => {
  const tabs = [tab(1, "Lisbon hotel"), tab(2, "Hotel Lisbon centre"), tab(3, "Lisbon hotel cheap"), tab(4, "Tax form")];
  const s = sortLocally(tabs, []);
  assert.equal([...s.matters.flatMap((m) => m.tabs), ...s.unsure].length, 4);
});
test("comes back on the right day", () => {
  const friday = new Date(2026, 11, 25, 15);
  assert.equal(new Date(backOn("friday", friday)).getDate(), 1);
  assert.equal(new Date(backOn("monday", friday)).getDate(), 28);
  assert.ok(backOn("tonight", new Date(2026, 11, 25, 23)) > new Date(2026, 11, 25, 23).getTime());
});
test("copied table survives odd characters", () => {
  const m = newMatter("Pick", "choose", [tab(1, "a")]);
  m.prep = { labels: ["Price"], pickTabId: 1, pickReason: "r", options: [{ tabId: 1, name: "A | B", cells: [{ value: "1\n2" }] }] };
  assert.match(asText(m), /\| A \/ B \| 1 2 \| https/);
});

test("Friday note: once, on Friday afternoon, only when something is open", async () => {
  const { fridayNote } = await import("../extension/src/lib/matters.js");
  const fri = new Date(2026, 11, 25, 15, 10); const run = { matters: [{ status: "ready" }, { status: "waiting" }] };
  assert.equal(fridayNote(run, 9, "", fri).title, "2 things are still open");
  assert.equal(fridayNote(run, 9, fri.toDateString(), fri), null);
  assert.equal(fridayNote(run, 9, "", new Date(2026, 11, 25, 9)), null);
  assert.equal(fridayNote(run, 9, "", new Date(2026, 11, 24, 16)), null);
  assert.equal(fridayNote(null, 4, "", fri), null);
  assert.equal(fridayNote(null, 31, "", fri).title, "31 tabs are open");
});
test("choices survive being copied to a colleague", async () => {
  const { rulesAsText, rulesFromText } = await import("../extension/src/lib/matters.js");
  const mine = [{ id: "a", about: "What matters most? (Choose a hotel: Lisbon)", text: "Quiet nights" }, { id: "b", about: "Budget?", text: "Under 200" }];
  assert.deepEqual(rulesFromText(rulesAsText(mine)).map(({ about, text }) => ({ about, text })), mine.map(({ about, text }) => ({ about, text })));
  assert.deepEqual(rulesFromText("hello\n- no arrow here"), []);
});

test("the free AI's leftovers join the group they belong to, and several sites mean a comparison", async () => {
  const { tidy } = await import("../extension/src/lib/small.js");
  const T = (id, title, host) => ({ id, title, url: `https://${host}/x` });
  const tabs = [T(1, "Casa Azul, Lisbon", "a.example"), T(2, "Hotel Rio, Lisbon", "b.example"), T(3, "Vila Sol, Lisbon", "c.example"), T(4, "Where to stay in Lisbon", "d.example"), T(5, "Weather", "e.example")];
  const [m] = tidy([{ title: "Book a room", kind: "do", tabIds: [1, 2, 3] }], tabs);
  assert.deepEqual(m.tabIds, [1, 2, 3, 4]); assert.equal(m.kind, "choose");
});

test("the free AI's words are looked up on the page", async () => {
  const { proven, sentenceFor } = await import("../extension/src/lib/small.js");
  const page = "Quiet, top floor. Rooms from 214 francs. To the centre: 6 min walk.\nFor complaints they want a person.";
  assert.deepEqual(proven("Quiet, top floor. To the centre: 6 min walk.", page), { value: "Quiet, top floor. To the centre: 6 min walk.", quote: "Quiet, top floor" });
  assert.equal(proven("Quiet, top floor. Free breakfast.", page).value, "Quiet, top floor.");
  assert.equal(proven("214 francs**", page).quote, "214 francs");
  assert.equal(sentenceFor("People with complaints want a person", page), "For complaints they want a person.");
  assert.equal(sentenceFor("Robots win everywhere soon", page), "");
});

test("the free AI never claims a lowest price that isn't one", async () => {
  const { priceOf, reasonFor } = await import("../extension/src/lib/small.js");
  assert.equal(priceOf("CHF 1’250 a night"), 1250); assert.equal(priceOf("$1,250"), 1250); assert.equal(priceOf("12,50 €"), 12.5); assert.equal(priceOf("on request"), null);
  const o = { cells: [{ value: "122 francs", quote: "122 francs" }, { value: "Quiet lane.", quote: "Quiet lane" }, { value: "Not on the page", quote: "" }] };
  assert.equal(reasonFor(o, true), "The lowest price here: 122 francs. Good: Quiet lane. The page names no weak point.");
});

const goal = (name, description = "", active = true) => ({ id: name, name, description, active });
test("areas: recognised by whole words, in English and German, and by your own words", async () => {
  const { topicOf } = await import("../extension/src/lib/matters.js");
  const t = (title, url = "https://x.example/") => ({ title, url });
  for (const [title, want] of [["Hotel Lisbon, rooms and rates", "Travel"], ["Flüge nach Porto", "Travel"], ["Elternabend der Schule", "Family"], ["Ihre Steuererklärung 2026", "Money"], ["Oak shelf, add to cart", "Shopping"], ["Miete und Heizkosten", "Home"], ["Zurich half marathon", "Fun"], ["Neue Funktion", ""], ["asdf", ""]]) assert.equal(topicOf(t(title)), want, title);
  assert.equal(topicOf(t("Choir rehearsal plan"), [goal("Choir", "rehearsal")]), "Choir");
});
test("areas you care about come first, and nothing gets lost", async () => {
  const tabs = [tab(1, "Hotel A"), tab(2, "Paper B"), tab(3, "Choir C")];
  const answer = { matters: [{ title: "Hotel", kind: "choose", topic: "Travel", tabIds: [1] }, { title: "Paper", kind: "read", topic: "learning", tabIds: [2] }, { title: "Choir", kind: "do", topic: "Choir", tabIds: [3] }], canGo: [] };
  assert.deepEqual(settle(answer, tabs, [goal("Choir")]).matters.map((m) => [m.title, m.topic]), [["Choir", "Choir"], ["Hotel", "Travel"], ["Paper", "Learning"]]);
  assert.deepEqual(settle(answer, tabs, [goal("Choir", "", false)]).matters.map((m) => m.title), ["Hotel", "Paper", "Choir"]);
});
test("a corrected area is remembered, even against the AI", async () => {
  const x = { ...tab(1, "Something"), url: "https://club.example/a" };
  assert.equal(settle({ matters: [{ title: "Pay", kind: "do", topic: "Money", tabIds: [1] }], canGo: [] }, [x], [goal("Fun", "club.example", false)]).matters[0].topic, "Fun");
});

import { findPrice, quickPrepare } from "../extension/src/lib/quick.js";
test("without an AI: finds the price of the thing, not the tax or the fee", () => {
  assert.equal(findPrice("City tax is 4 francs per night. A room costs CHF 1'250 per month.").value, "CHF 1'250 per month");
  assert.equal(findPrice("Das Zimmer kostet 149 Franken pro Nacht.").unit, "night");
  assert.equal(findPrice("Founded in 1968, 12 rooms."), null);
});
test("without an AI: suggests only between prices of the same kind, with proof", () => {
  const page = (id, text) => ({ id, title: `Hotel ${id}, Lisbon`, text });
  const m = { title: "Finish Hotel Lisbon" };
  const same = quickPrepare(m, [page(1, "Rooms cost 168 francs per night. Free cancellation until 2 days before."), page(2, "Rooms cost 149 francs per night.")]);
  assert.equal(same.kind, "choose"); assert.equal(same.prep.pickTabId, 2);
  const mixed = quickPrepare(m, [page(1, "Rooms cost 168 francs per night."), page(2, "Only 900 euros per month.")]);
  const checked = checkQuotes(mixed.prep, "choose", [page(1, "Rooms cost 168 francs per night."), page(2, "Only 900 euros per month.")]);
  assert.equal(checked.pickTabId, null); assert.ok(checked.options.every((o) => o.cells[0].found));
  assert.equal(quickPrepare(m, [page(1, "Please register by 31 January 2027 on this page.")]).kind, "do");
  assert.equal(quickPrepare(m, [page(1, "The old town has many quiet hotels near the river and the park.")]).kind, "read");
});

import { PEOPLE } from "../extension/src/panel/people.js";
test("the sample people are complete: every suggestion and point belongs to a real tab", () => {
  for (const p of [PEOPLE.student, PEOPLE.curious]) {
    const tabs = [...p.groups.flatMap((g) => g.tabs), ...p.go, ...p.unsure, ...p.own];
    assert.equal(p.count, tabs.length);
    for (const [title, address] of tabs) assert.equal(isPrivateUrl(`https://${address}`), p.own.some((o) => o[0] === title), title);
    for (const g of p.groups) {
      if (g.kind === "choose") { for (const t of g.tabs) assert.equal(t.length, 2 + g.labels.length); for (const [i, why] of Object.values(g.pick)) assert.ok(g.tabs[i] && why); }
      for (const [i] of g.points ?? []) assert.ok(g.tabs[i], g.title);
    }
  }
  assert.equal(PEOPLE.curious.count, 43);
});
