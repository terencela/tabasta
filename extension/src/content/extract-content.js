/**
 * Injected on demand. The return value is read by the extension.
 */
(() => {
  const LIMIT = 14000;
  const textOf = (el) => (el?.innerText ?? el?.textContent ?? "").replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  // The page's own main part first. Menus and footers only when there is nothing better.
  const main = ["article", "main", '[role="main"]', "#content"]
    .map((s) => textOf(document.querySelector(s)))
    .sort((a, b) => b.length - a.length)[0];
  const seen = main && main.length > 400 ? main : textOf(document.body);
  // Parts a page hides from a plain look: web components, and frames of the same website. The browser keeps other websites' frames closed.
  const inside = (root, deep = 0) => deep > 4 ? [] : [...root.querySelectorAll("*")].flatMap((el) => {
    if (el.shadowRoot) return [[...el.shadowRoot.children].filter((c) => !/^(STYLE|SCRIPT|TEMPLATE)$/.test(c.tagName)).map(textOf).join("\n"), ...inside(el.shadowRoot, deep + 1)];
    if (el.tagName !== "IFRAME" || !el.offsetWidth) return [];
    try { return el.contentDocument?.body ? [textOf(el.contentDocument.body), ...inside(el.contentDocument, deep + 1)] : []; } catch { return []; }
  });
  const text = [seen, ...inside(document).filter((t) => t && !seen.includes(t))].join("\n");
  // Event pages often describe themselves in a hidden block for search engines. A page that lists several events is left out.
  const events = [];
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if ([x["@type"]].flat().some((t) => /Event$|^Festival$/.test(t)) && x.startDate) events.push(x); if (x["@graph"]) walk(x["@graph"]); } };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { try { walk(JSON.parse(s.textContent)); } catch { /* broken block */ } }
  const one = new Set(events.map((e) => e.name)).size === 1 ? events[0] : null;
  const where = [one?.location].flat()[0]; const address = where?.address;
  const event = one && { name: String(one.name ?? "").slice(0, 200), start: String(one.startDate), end: String(one.endDate ?? ""), place: typeof where === "string" ? where : [where?.name, typeof address === "string" ? address : address?.streetAddress, address?.addressLocality].filter((v) => typeof v === "string" && v).reduce((all, v) => (all.includes(v) ? all : all ? `${all}, ${v}` : v), "").slice(0, 200) };
  const form = [...document.forms].some((f) => { const l = [...f.elements].filter((e) => e.offsetWidth > 8 && /^(text|email|tel)$/.test(e.type)); return l.length > 1 && l.some((e) => e.type === "email" || /mail/i.test(`${e.name} ${e.id} ${e.autocomplete}`)) && !f.querySelector("input[type=password]"); });
  return {
    event,
    form,
    title: document.title || "",
    text: text.slice(0, LIMIT),
    cut: text.length > LIMIT,
    excerpt: text.slice(0, 1200).replace(/\s+/g, " "),
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
})();
