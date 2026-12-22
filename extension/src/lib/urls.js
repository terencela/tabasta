const SKIP_PREFIXES = [
  "chrome://", "chrome-extension://", "edge://", "about:", "devtools://",
  "safari-extension://", "safari-web-extension://", "brave://", "vivaldi://", "arc://", "file://",
];

export function isSavableUrl(url) {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase();
  if (/^(javascript|data|blob|view-source):/.test(lower)) return false;
  return !SKIP_PREFIXES.some((p) => lower.startsWith(p));
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Pages whose title alone can give something away. Nothing about them is read or sent.
const PRIVATE_HOST = [
  /(^|\.)(mail|webmail|outlook|gmail|proton|messages|messenger|whatsapp|telegram|signal|slack|teams)\./,
  /(^|\.)(e-?banking|ebank|onlinebanking|netbanking|bank|banking|login|signin|accounts?|auth|sso|id|pay|wallet)\./,
  /(bank|postfinance|raiffeisen|ubs\.|paypal|revolut|twint|wise\.com|stripe\.com|coinbase|1password|bitwarden|lastpass)/,
  /(health|patient|clinic|hospital|spital|krankenkasse|doctolib|medgate|therap|pharma|apotheke)/,
  /(^|\.)(tax|steuer|payroll|hr)\./,
];
const PRIVATE_PATH = /\/(login|signin|sign-in|checkout|payment|account|password|reset|invoice|inbox)(\/|$|\?)/;

export function isPrivateUrl(url, allowedHosts = []) {
  const host = hostOf(url);
  if (allowedHosts.includes(host)) return false;
  let path = "";
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    return true;
  }
  return PRIVATE_HOST.some((r) => r.test(host.toLowerCase())) || PRIVATE_PATH.test(path);
}

/** Address without query or fragment: those can hold personal tokens. */
export function publicAddress(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "") + u.pathname.slice(0, 120);
  } catch {
    return "";
  }
}

export function sameSpot(url) {
  try {
    const u = new URL(url);
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/.test(k)) u.searchParams.delete(k);
    return u.toString().replace(/\/$/, "");
  } catch {
    return url;
  }
}

export function isSearchPage(url) {
  try {
    const u = new URL(url);
    return /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|ecosia\.org)$/.test(u.hostname) && u.searchParams.has("q");
  } catch {
    return false;
  }
}

/** The browser's own copy of a site's icon. Loading it from the site would tell the site. */
export function iconOf(tab) {
  if (tab.favIconUrl?.startsWith("data:image/")) return tab.favIconUrl;
  const api = globalThis.chrome;
  return api?.sidePanel ? api.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(tab.url)}&size=32`) : "";
}

/** The site a tab belongs to, written the way the browser asks for access. */
export function siteOf(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? `${u.protocol}//${u.hostname}/*` : "";
  } catch {
    return "";
  }
}
