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
  return {
    title: document.title || "",
    text: text.slice(0, LIMIT),
    cut: text.length > LIMIT,
    excerpt: text.slice(0, 1200).replace(/\s+/g, " "),
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
})();
