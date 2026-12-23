/**
 * Injected after the person presses "Fill in the form". Types their details into the sign-up form that is open.
 * It never presses a button, never ticks a box, never touches a field that already has something in it.
 */
export function fillForm(me) {
  // The whole label has to ask for the detail. "Name" counts, "Street name" doesn't. When in doubt the field is left to the person.
  const RULES = [
    ["name", /^(full name|first and last name|first last name|name|name and surname|vor und nachname|vorname und nachname|vorname nachname|name vorname|vollständiger name|nom complet|pr[ée]nom et nom|nom et pr[ée]nom)$/],
    ["first", /^(first ?name|given name|fname|forename|vorname|rufname|pr[ée]nom|nome)$/],
    ["last", /^(last ?name|family name|lname|surname|nachname|familienname|nom|nom de famille|cognome)$/],
    ["email", /^(e ?mail|e ?mail ?(address|adresse)|mail ?adresse|mail|adresse e ?mail|(confirm|repeat|re enter) e ?mail( address)?|e ?mail( adresse)? (bestätigen|wiederholen))$/],
    ["phone", /^(phone|phone ?number|telephone( number)?|mobile( phone)?( number)?|cell ?phone|tel|telefon|telefonnummer|handy|handynummer|mobilnummer|mobiltelefon|t[ée]l[ée]phone|num[ée]ro de t[ée]l[ée]phone)$/],
    ["company", /^(company|company ?name|organi[sz]ation|organi[sz]ation name|company or organi[sz]ation|employer|firma|firmenname|unternehmen|organisation|arbeitgeber|entreprise|soci[ée]t[ée]|nom de l entreprise)$/],
    ["role", /^(job ?title|title and role|role|position|job role|funktion|berufsbezeichnung|jobtitel|fonction|poste)$/],
    ["city", /^(city|town|city or town|ort|wohnort|stadt|ville|citt[àa])$/],
  ];
  const AUTO = { name: "name", "given-name": "first", "family-name": "last", email: "email", tel: "phone", organization: "company", "organization-title": "role", "address-level2": "city" };
  const OTHERS = /guest|friend|partner|child|\bkind(er)?\b|spouse|manager|colleague|speaker|emergency|notfall|begleit|kolleg|referr|invit|\b(attendee|person|participant|teilnehmer\w*|ticket) ?([2-9]|\d\d)\b|second attendee|gast\b|invoice|rechnung|billing/;
  const plain = (s) => String(s ?? "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/\(.*?\)|optional|required|pflichtfeld|facultatif/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/^ ?(please |bitte )?(enter |type )?(your |my |ihre? |deine? |votre |il tuo )?/, "").replace(/^(attendee|participant|registrant|user|contact|teilnehmer)( 1| 0)? (?=.)/, "").trim();
  const value = { ...me, name: [me.first, me.last].filter(Boolean).join(" ") };
  const docs = [document];
  for (const f of document.querySelectorAll("iframe")) { try { if (f.offsetWidth && f.contentDocument?.body) docs.push(f.contentDocument); } catch { /* another website, off limits */ } }
  const inside = (root) => [...root.querySelectorAll("*")].flatMap((el) => (el.shadowRoot ? [el, ...inside(el.shadowRoot)] : [el]));
  const rawLabel = (f) => (f.labels?.[0]?.innerText || f.getAttribute("aria-label") || (f.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => id && f.getRootNode().getElementById?.(id)?.innerText).filter(Boolean).join(" ") || f.placeholder || "").replace(/\s+/g, " ").trim();
  const labelOf = (f) => (rawLabel(f) || plain(f.name)).replace(/\s*[*:]\s*/g, " ").trim().slice(0, 60);
  const must = (f) => f.required || f.getAttribute("aria-required") === "true" || /\*/.test(rawLabel(f));
  // Some forms hide a field to catch robots. Whatever a person can't see is left alone.
  const seen = (f) => {
    const r = f.getBoundingClientRect(); const w = f.ownerDocument.defaultView;
    if (r.width < 8 || r.height < 8 || r.right + w.scrollX < 0 || r.bottom + w.scrollY < 0) return false;
    for (let el = f; el; el = el.parentElement) { const s = w.getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) < 0.05) return false; }
    return true;
  };
  const match = (t) => RULES.find(([, re]) => re.test(plain(t)))?.[0] ?? "";
  const kindOf = (f) => {
    if (f.tagName !== "INPUT" || !["text", "email", "tel", ""].includes(f.type)) return "";
    const auto = (f.getAttribute("autocomplete") || "").toLowerCase().split(/\s+/).pop();
    if (/^cc-|password|one-time|username|nickname/.test(auto)) return "";
    const around = `${rawLabel(f)} ${f.placeholder} ${f.name.replace(/[^a-z0-9]+/gi, " ")} ${f.closest("fieldset")?.querySelector("legend")?.innerText ?? ""}`.toLowerCase();
    if (OTHERS.test(around)) return "";
    const seenAs = match(rawLabel(f)) || (rawLabel(f) ? "" : match(f.name) || match(f.id));
    if (seenAs) return f.type === "email" ? "email" : f.type === "tel" ? "phone" : seenAs;
    if (AUTO[auto]) return AUTO[auto];
    return f.type === "email" && /e-?mail/i.test(rawLabel(f) || "email") ? "email" : "";
  };
  const fields = docs.flatMap(inside).filter((f) => /^(input|select|textarea)$/i.test(f.tagName) && !/^(hidden|submit|button|reset|image|search)$/.test(f.type) && !f.disabled && !f.readOnly && !f.closest('[role="search"]') && seen(f));
  const groups = new Map();
  for (const f of fields) { const box = f.closest('form, dialog, [role="dialog"]') ?? f.getRootNode(); groups.set(box, [...(groups.get(box) ?? []), f]); }
  // Which form is the sign-up? The words on its button decide first, then how many of the person's details it asks for.
  const buttonOf = (box) => { const l = [...(box.querySelectorAll?.('button, input[type="submit"]') ?? [])].filter(seen); return (l.find((x) => x.type === "submit") ?? l.at(-1)); };
  const YES = /regist|sign ?up|anmeld|book|reserv|ticket|rsvp|join|attend|inscri|teilnehmen|check ?out|weiter|continue|next/i, NO = /subscri|newsletter|abonn|send message|contact|nachricht|comment|kommentar|search|suche|log ?in|sign ?in/i;
  const rated = [...groups.entries()].map(([box, list]) => { const button = buttonOf(box); const says = (button?.innerText || button?.value || "").replace(/\s+/g, " ").trim().slice(0, 40); const known = new Set(list.map(kindOf).filter(Boolean)).size; return { list, says, known, score: known + (YES.test(says) ? 3 : NO.test(says) ? -9 : 0) }; }).filter((g) => g.known > 1 && g.score > 0 && !g.list.some((f) => f.type === "password" && g.known < 2)).sort((a, b) => b.score - a.score);
  const best = rated[0];
  // Another website's form inside this page can't be reached. Small frames are maps, ads and buttons.
  if (!best) return { found: false, framed: [...document.querySelectorAll("iframe")].some((f) => { let far = false; try { far = !f.contentDocument; } catch { far = true; } return far && f.offsetWidth > 260 && f.offsetHeight > 260 && seen(f); }), filled: [], left: [] };
  const filled = [], left = [];
  const radios = new Set(), used = new Set();
  for (const f of best.list) {
    const label = labelOf(f) || "A field without a name";
    if (f.type === "checkbox" || f.type === "radio") {
      const key = f.type === "radio" ? f.name : label;
      if (radios.has(key)) continue;
      radios.add(key);
      const done = f.type === "radio" ? best.list.some((x) => x.type === "radio" && x.name === f.name && x.checked) : f.checked;
      const q = f.type === "radio" ? f.closest("fieldset")?.querySelector("legend")?.innerText.trim().slice(0, 60) || label : label;
      if (!done && must(f)) left.push(f.type === "checkbox" ? `tick "${q}"` : q);
      continue;
    }
    if (f.value.trim()) { used.add(kindOf(f)); continue; }
    const kind = kindOf(f);
    // The same question twice is about a second person, unless it asks to repeat the email.
    const again = kind && used.has(kind) && !/confirm|repeat|re-?enter|bestätig|wiederhol/i.test(labelOf(f));
    const text = kind && !again && value[kind];
    if (kind) used.add(kind);
    if (text && (f.maxLength < 0 || text.length <= f.maxLength)) {
      Object.getOwnPropertyDescriptor(f.ownerDocument.defaultView.HTMLInputElement.prototype, "value").set.call(f, text);
      for (const e of ["input", "change", "blur"]) f.dispatchEvent(new f.ownerDocument.defaultView.Event(e, { bubbles: true, composed: true }));
      if (f.value === text) { f.style.setProperty("box-shadow", "inset 0 -3px 0 #ffd91a"); filled.push(label); continue; }
    }
    if (!f.value.trim() && must(f)) left.push(label);
  }
  const next = best.list.find((f) => !f.value?.trim() && must(f)) ?? best.list[0];
  next.scrollIntoView({ block: "center" });
  return { found: true, button: best.says, filled, left: [...new Set(left)] };
}
