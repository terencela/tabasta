import test from "node:test";
import assert from "node:assert/strict";
import { calendarFile, dayIn, eventOf, googleLink, timeIn } from "../extension/src/lib/event.js";
import { makeBackup, mergeBackup, worthSaving } from "../extension/src/lib/backup.js";
const now = new Date(2026, 11, 23, 12);

test("days are read the way people write them", () => {
  for (const [line, date, guessed] of [["18 March 2027", "2027-03-18", false], ["18. März 2027, 19 Uhr", "2027-03-18", false], ["March 18th, 2027", "2027-03-18", false], ["Thu 18 March, 6 pm", "2027-03-18", true], ["2027-03-18", "2027-03-18", false], ["18.03.2027", "2027-03-18", false], ["on 24 December", "2026-12-24", true]]) assert.deepEqual(dayIn(line, now), { date, guessed }, line);
  assert.equal(dayIn("31 February 2027", now), null); assert.equal(dayIn("You may 5 times try", now)?.guessed ?? true, true);
});
test("times are read, prices are not", () => {
  assert.equal(timeIn("starts 6:30 pm"), "18:30"); assert.equal(timeIn("um 19 Uhr"), "19:00"); assert.equal(timeIn("9 am"), "09:00"); assert.equal(timeIn("12 am"), "00:00"); assert.equal(timeIn("18.03.2027"), ""); assert.equal(timeIn("90 francs"), "");
});
test("what the page declares wins, deadlines and past days are left out", () => {
  assert.equal(eventOf({ title: "x", text: "", event: { name: "Agents Day", start: "2027-03-18T18:00:00+01:00", end: "2027-03-18T21:00:00+01:00", place: "Zurich" } }, now).time, "18:00");
  assert.equal(eventOf({ title: "x", text: "", event: { name: "Old", start: "2025-03-18" } }, now), null);
  const day = eventOf({ title: "x", text: "", event: { name: "Founders — Meet", start: "2027-03-18T00:00:00+01:00", end: "2027-03-18T23:59:00+01:00" } }, now); assert.equal(day.title, "Founders — Meet"); assert.equal(day.time, "");
  assert.equal(eventOf({ title: "All events", text: [1, 2, 3, 4, 5, 6].map((d) => `Meetup on ${d} March 2027`).join("\n") }, now), null);
  const e = eventOf({ title: "Meetup | Site", text: "Register by 1 February 2027.\nThe meetup is on 4 February 2027\nDoors 18:30" }, now);
  assert.equal(e.date, "2027-02-04"); assert.equal(e.title, "Meetup"); assert.equal(e.time, "18:30"); assert.equal(e.declared, false);
  assert.equal(eventOf({ title: "Oak shelf", text: "Delivered 4 February 2027" }, now), null);
});
test("calendar entries: whole days end the day after, long lines are folded, nothing can break out", () => {
  const base = { title: "A, b; c", date: "2027-03-31", time: "", endDate: "", endTime: "", place: "" };
  const f = calendarFile(base, "https://a.example", "id", now); assert.match(f, /DTSTART;VALUE=DATE:20270331\r\nDTEND;VALUE=DATE:20270401/); assert.match(f, /SUMMARY:A\\, b\\; c/);
  assert.match(calendarFile({ ...base, time: "23:30" }, ""), /DTEND:20270401T003000/);
  const long = calendarFile({ ...base, title: "Zürich ".repeat(30) + "\nBEGIN:VALARM" }, ""); assert.ok(long.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)); assert.ok(!/\r\nBEGIN:VALARM/.test(long));
  assert.equal(new URL(googleLink({ ...base, time: "18:00", endTime: "21:00" }, "")).searchParams.get("dates"), "20270331T180000/20270331T210000");
});
test("a copy holds everything but the key, and comes back whole", () => {
  const k = { id: "a", title: "Hotel", kind: "choose", state: "later", due: 5, closedAt: 3, prep: null, tabs: [{ id: 1, url: "https://h.example", title: "H" }] };
  const store = { hd_kept: [k], hd_rules: [{ id: "r", about: "Q", text: "Quiet" }], ttw_goals: [{ id: "g", name: "Travel", active: true }], ttw_sessions: [{ id: "s", title: "Old", tabs: [{ tabId: 4, url: "https://o.example", title: "O" }] }], hd_run: { matters: [{ ...k, id: "b" }] }, hd_settings: { apiKey: "sk-ant-secret" }, hd_me: { email: "me@x.example" } };
  const file = JSON.stringify(makeBackup(store)); assert.ok(!/sk-ant|me@x/.test(file)); assert.ok(worthSaving(JSON.parse(file))); assert.ok(!worthSaving(makeBackup({})));
  const none = { kept: [], old: [], rules: [], goals: [] }; const r = mergeBackup(file, none);
  assert.equal(r.added, 3); assert.equal(r.kept.find((x) => x.id === "a").due, 5); assert.equal(r.old[0].tabs[0].tabId, 4); assert.equal(r.goals[0].name, "Travel");
  assert.equal(mergeBackup(file, r).added, 0);
});
test("a strange file is refused, dangerous addresses stay out", () => {
  const none = { kept: [], old: [], rules: [], goals: [] };
  for (const bad of ["x", "{}", "[]", "null"]) assert.throws(() => mergeBackup(bad, none), /isn't a copy/);
  assert.equal(mergeBackup({ halfdone: 1, kept: [{ id: "z", title: "t", tabs: [{ url: "javascript:alert(1)" }] }] }, none).added, 0);
});
test("a copy saved under the old name still opens, a strange file does not", () => {
  const none = { kept: [], old: [], rules: [], goals: [], run: null };
  const kept = [{ id: "z", title: "t", tabs: [{ url: "https://a.example/" }] }];
  assert.equal(mergeBackup({ halfdone: 1, kept }, none).added, 1);
  assert.equal(mergeBackup({ ...makeBackup({ hd_kept: kept }), }, none).added, 1);
  assert.throws(() => mergeBackup({ kept }, none), /Tabasta/);
});
