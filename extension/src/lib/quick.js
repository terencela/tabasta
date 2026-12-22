// The first half without any AI: prices and telling sentences, found by plain code in the words of the pages.
// Works at once on every computer. Nothing is downloaded and nothing is sent.
import { priceOf } from "./small.js";

const MONEY = /(?:CHF|EUR|USD|GBP|Fr\.|€|\$|£)\s?\d(?:[\d'’.,]*\d)?|\d(?:[\d'’.,]*\d)?\s?(?:CHF|EUR|USD|GBP|francs?|Franken|Fr\.|euros?|€|dollars?|pounds?|£)(?![\p{L}])/giu;
const UNIT = /^\s?(?:(?:per|a|an|each|pro|\/)\s?)(night|nacht|month|monat|person|year|jahr|week|woche|day|tag)\b/i;
const SAME = [["chf", /chf|fr\.|fran/i], ["eur", /eur|€/i], ["usd", /usd|\$|dollar/i], ["gbp", /gbp|£|pound/i]];
const TERMS = { nacht: "night", monat: "month", jahr: "year", woche: "week", tag: "day" };
const NOT_THE_PRICE = /\b(tax|fee|deposit|shipping|delivery|save|discount|off|instead of|was|kurtaxe|gebühr|depot|versand|lieferung|rabatt|statt)\b/i;
const GOOD = /\b(free|included|includes|quiet|cancel|warranty|garden|breakfast|minutes?|walk|rated|gratis|kostenlos|inklusive|inbegriffen|ruhig|garantie|stornier\w*|frühstück|minuten)\b/i;
const DUE = /\b(by|until|before|deadline|due|register|sign up|submit|upload|apply|please|bis|spätestens|frist|anmeld\w*|einreichen|bitte)\b/i;
const NOISE = /cookie|newsletter|javascript|privacy policy|all rights|datenschutz|copyright|subscribe|log ?in/i;
const sentences = (s) => String(s ?? "").split(/(?<=[.!?])\s+(?=[\p{Lu}\d"“])|\n+/u).map((x) => x.trim()).filter((x) => x.length > 15 && x.length < 240 && !NOISE.test(x));
const nameOf = (t) => String(t).split(/\s[|–—-]\s|,\s/)[0].trim().slice(0, 50) || String(t).slice(0, 50);

/** The price of the thing itself. Prices with "per night" and the like win, taxes and fees are passed over. */
export function findPrice(text) {
  const found = [];
  for (const line of String(text ?? "").split(/(?<=[.!?])\s+(?=[\p{Lu}])|\n+/u)) {
    if (NOT_THE_PRICE.test(line)) continue;
    for (const m of line.matchAll(MONEY)) {
      const unit = line.slice(m.index + m[0].length).match(UNIT);
      found.push({ value: m[0] + (unit?.[0] ?? ""), amount: priceOf(m[0]), money: SAME.find(([, re]) => re.test(m[0]))?.[0], unit: unit ? TERMS[unit[1].toLowerCase()] ?? unit[1].toLowerCase() : "", line });
    }
  }
  return found.find((f) => f.unit) ?? found[0] ?? null;
}

export function quickPrepare(matter, all) {
  const pages = all.filter((p) => p.text);
  const about = new Set(matter.title.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []);
  const priced = pages.map((p) => ({ p, price: findPrice(p.text) }));
  const have = priced.filter((x) => x.price);
  if (have.length > 1) {
    const options = priced.map(({ p, price }) => {
      const good = sentences(p.text).find((s) => GOOD.test(s) && s !== price?.line && s.length < 130) ?? "";
      return { tabId: p.id, name: nameOf(p.title), cells: [{ label: "Price", value: price?.value ?? "Not found", quote: price?.value ?? "" }, { label: "Worth knowing", value: good || "Open the page", quote: good }] };
    });
    // Only prices of the same kind can be compared: 90 francs a night says nothing about 900 euros a month.
    const fair = have.every((x) => x.price.money === have[0].price.money && x.price.unit === have[0].price.unit);
    const best = fair ? [...have].sort((a, b) => a.price.amount - b.price.amount)[0] : null;
    if (best) options.sort((a, b) => (b.tabId === best.p.id) - (a.tabId === best.p.id));
    const none = priced.length - have.length;
    return { kind: "choose", prep: { quick: true, labels: ["Price", "Worth knowing"], options, pickTabId: best?.p.id ?? null, pickReason: best ? `The lowest of ${have.length} prices found: ${best.price.value}. This looks at the price only.` : "", question: "", answers: [], missing: [none && `No price found on ${none === 1 ? "1 page" : `${none} pages`}.`, !fair && "The prices are of different kinds, so there is no suggestion."].filter(Boolean).join(" "), usedRules: [] } };
  }
  const score = (s) => (s.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).filter((w) => about.has(w)).length + (/\d/.test(s) ? 1 : 0) + (s.length > 40 ? 1 : 0);
  const due = pages.flatMap((p) => sentences(p.text).filter((s) => DUE.test(s) && /\d/.test(s)).slice(0, 2).map((s) => ({ text: s, tabId: p.id, quote: s })));
  if (due.length) return { kind: "do", prep: { quick: true, gist: "These sentences ask you for something or name a date.", steps: due.slice(0, 6), usedRules: [] } };
  const points = pages.flatMap((p) => sentences(p.text).filter((s) => s !== p.title).sort((a, b) => score(b) - score(a)).slice(0, 2).map((s) => ({ text: s, tabId: p.id, quote: s }))).slice(0, 7);
  return { kind: "read", prep: { quick: true, gist: `The most telling sentences from ${pages.length === 1 ? "this page" : `these ${pages.length} pages`}.`, points, next: [], usedRules: [] } };
}
