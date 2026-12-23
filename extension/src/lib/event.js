// Dates of events and the calendar entry. Plain code, nothing is sent.
const MONTHS = "jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch)?|märz?|apr(?:il)?|may|mai|june?|juni?|july?|juli?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dez(?:ember)?";
const NR = { jan: 1, feb: 2, mar: 3, mär: 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12 };
const two = (n) => String(n).padStart(2, "0");
const real = (y, m, d) => { const t = new Date(y, m - 1, d); return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d; };
const LINE = /\b(deadline|register by|sign up by|until|before|closes|anmeldeschluss|bis|updated|published|posted|veröffentlicht|copyright|©)\b/i;

/** Finds the day in a line. Without a year it takes the next time that day comes round and says so. */
export function dayIn(line, now = new Date()) {
  let y, m, d, guessed = false, hit;
  if ((hit = line.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/))) [y, m, d] = hit.slice(1).map(Number);
  else if ((hit = line.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th|\\.)?\\s+(?:of\\s+)?(${MONTHS})\\b\\.?,?\\s*(20\\d\\d)?`, "iu")))) { d = +hit[1]; m = NR[hit[2].slice(0, 3).toLowerCase()]; y = +hit[3] || 0; }
  else if ((hit = line.match(new RegExp(`\\b(${MONTHS})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:),?\\s*(20\\d\\d)?`, "iu")))) { m = NR[hit[1].slice(0, 3).toLowerCase()]; d = +hit[2]; y = +hit[3] || 0; }
  else if ((hit = line.match(/\b(\d{1,2})\.(\d{1,2})\.(20\d\d)\b/))) { d = +hit[1]; m = +hit[2]; y = +hit[3]; }
  if (!hit) return null;
  if (!y) { guessed = true; y = now.getFullYear(); if (new Date(y, m - 1, d + 1) < now) y++; }
  return real(y, m, d) ? { date: `${y}-${two(m)}-${two(d)}`, guessed } : null;
}
export function timeIn(line) {
  const hit = line.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)(?!\.?\d)\s*([ap]\.?m\b)?/i) ?? line.match(/\b(1[0-2]|[1-9])()\s*([ap]\.?m\b)/i) ?? line.match(/\b([01]?\d|2[0-3])()\s*Uhr\b/i);
  if (!hit) return "";
  let h = +hit[1]; const half = hit[3]?.[0].toLowerCase();
  if (half === "p" && h < 12) h += 12;
  if (half === "a" && h === 12) h = 0;
  return `${two(h)}:${hit[2] || "00"}`;
}

/** What the page itself declares comes first, then the first day in its text that isn't a deadline. */
export function eventOf(page, now = new Date()) {
  const e = page.event;
  const title = (e?.name ? String(e.name) : String(page.title || "").split(/\s[|–—·]\s/)[0]).trim().slice(0, 120);
  // Event pages write the place's own clock time. It is taken as written, not moved to this computer's time zone.
  // Only a time given in world time (a Z at the end) is moved to this computer's clock.
  const zulu = /T.*Z$/.test(e?.start ?? "");
  const local = (v) => { const t = new Date(v); return Number.isNaN(+t) ? "" : `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}T${two(t.getHours())}:${two(t.getMinutes())}`; };
  const at = (v) => (/T.*Z$/.test(v ?? "") ? local(v) : String(v ?? ""));
  const s = at(e?.start).match(/^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d))?/);
  if (s) {
    if (new Date(`${s[1]}T23:59`) < now) return null;
    const end = at(e.end).match(/^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d))?/);
    if (s[2] === "00:00" && (!end?.[2] || end[2] >= "23:00" || end[2] === "00:00")) { s[2] = ""; if (end) end[2] = ""; } // midnight to midnight means the whole day
    return { title, date: s[1], time: s[2] ?? "", endDate: end?.[1] ?? "", endTime: end?.[2] ?? "", place: String(e.place ?? "").slice(0, 160), guessed: zulu, declared: true };
  }
  if (!page.form && !/\b(event|register|registration|sign up|ticket|tickets|join us|conference|meetup|workshop|marathon|concert|anmeld\w*|veranstaltung|konferenz|konzert)\b/i.test(`${page.title} ${page.text?.slice(0, 3000)}`)) return null;
  const lines = String(page.text ?? "").split(/(?<=[!?]|\D\.)\s+|\n+/).filter((l) => l.length < 240 && !LINE.test(l));
  if (new Set(lines.map((l) => dayIn(l, now)?.date).filter(Boolean)).size > 4) return null; // a list of many events, not one
  for (const [i, line] of lines.entries()) {
    const day = dayIn(line, now);
    if (!day || new Date(`${day.date}T23:59`) < now) continue;
    return { title, date: day.date, time: timeIn(line) || timeIn(lines[i + 1] ?? ""), endDate: "", endTime: "", place: "", guessed: day.guessed, declared: false };
  }
  return null;
}

const next = (date, n = 1) => { const [y, m, d] = date.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
/** Start and end without a time zone, so the calendar shows the hour that is on the page. */
function span(e) {
  const flat = (s) => s.replace(/[-:]/g, "");
  if (!e.time) return { day: true, from: flat(e.date), to: flat(next(e.endDate && e.endDate >= e.date ? e.endDate : e.date)) };
  let date = e.endDate || e.date, time = e.endTime;
  if (!time || `${date}T${time}` <= `${e.date}T${e.time}`) { const h = +e.time.slice(0, 2) + 1; date = h > 23 ? next(e.date) : e.date; time = `${two(h % 24)}:${e.time.slice(3)}`; }
  return { day: false, from: `${flat(e.date)}T${flat(e.time)}00`, to: `${flat(date)}T${flat(time)}00` };
}
const safe = (s) => String(s).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
/** Calendar files allow 75 bytes a line. Longer ones go on in the next line after a space. */
const fold = (line) => { const out = []; let part = "", size = 0; for (const c of line) { const n = new TextEncoder().encode(c).length; if (size + n > 73) { out.push(part); part = " "; size = 1; } part += c; size += n; } return [...out, part].join("\r\n"); };
export function calendarFile(e, url, id = crypto.randomUUID(), now = new Date()) {
  const s = span(e); const kind = s.day ? ";VALUE=DATE" : "";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Halfdone//EN", "BEGIN:VEVENT", `UID:${id}`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART${kind}:${s.from}`, `DTEND${kind}:${s.to}`, `SUMMARY:${safe(e.title)}`, e.place && `LOCATION:${safe(e.place)}`, url && `URL:${url}`, "END:VEVENT", "END:VCALENDAR", ""].filter((l, i, a) => l || i === a.length - 1).map((l) => (l ? fold(l) : l)).join("\r\n");
}
export function googleLink(e, url) {
  const s = span(e);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${s.from}/${s.to}`, details: url ?? "", location: e.place ?? "" })}`;
}
