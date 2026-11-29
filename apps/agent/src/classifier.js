/**
 * Decides what the window in front is. Rules come from the parent dashboard
 * (Study sources page) and are checked highest priority first; first match wins.
 */

const BROWSER = /chrome|safari|firefox|edge|brave|arc|opera|vivaldi|chromium|orion|zen|sidekick|wavebox/i;
const PDF_APPS = /^(preview|adobe acrobat|acrobat reader|adobe acrobat reader|adobe acrobat reader dc|pdf expert|skim|foxit pdf reader|highlights|pdf reader pro)$/i;

const list = (s) =>
  String(s ?? "")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

export function normalize(win) {
  if (!win) return null;
  const app = win.owner?.name ?? "";
  const bundleId = win.owner?.bundleId ?? "";
  const title = (win.title ?? "").trim();
  const url = win.url ?? "";
  let domain = "";
  if (url) {
    try {
      domain = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      /* not a web address */
    }
  }
  return { app, bundleId, title, url, domain, isBrowser: BROWSER.test(app) || BROWSER.test(bundleId), isSelf: false };
}

function titleMatches(title, pattern) {
  if (!title) return false;
  const p = String(pattern ?? "").trim();
  if (p.startsWith("/") && p.lastIndexOf("/") > 0) {
    const end = p.lastIndexOf("/");
    try {
      return new RegExp(p.slice(1, end), p.slice(end + 1) || "i").test(title);
    } catch {
      return false;
    }
  }
  const t = title.toLowerCase();
  return list(p).some((w) => t.includes(w));
}

function domainMatches(domain, patterns) {
  return patterns.some((raw) => {
    const p = raw.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    return domain === p || domain.endsWith(`.${p}`);
  });
}

function matches(rule, ctx) {
  let ok = false;
  switch (rule.matchType) {
    case "domain": {
      const pats = list(rule.pattern);
      if (ctx.domain) ok = domainMatches(ctx.domain, pats);
      else if (ctx.isBrowser && ctx.title) {
        // No address available (Firefox, or Accessibility not granted): fall back to the tab title.
        const t = ctx.title.toLowerCase();
        const words = [
          String(rule.name).toLowerCase().replace(/\(.*?\)/g, "").trim(),
          ...pats.map((p) => p.split(".")[0]),
        ].filter((w) => w.length >= 3);
        ok = words.some((w) => t.includes(w));
      }
      break;
    }
    case "app": {
      const a = ctx.app.toLowerCase();
      const b = ctx.bundleId.toLowerCase();
      ok = list(rule.pattern).some((p) => a === p || b === p);
      break;
    }
    case "title":
      ok = titleMatches(ctx.title, rule.pattern);
      break;
    case "url":
      ok = !!ctx.url && list(rule.pattern).some((p) => ctx.url.toLowerCase().includes(p));
      break;
    case "pdf":
      ok = /\.pdf\b/i.test(ctx.title) || /\.pdf([?#]|$)/i.test(ctx.url) || (PDF_APPS.test(ctx.app) && !!ctx.title);
      break;
  }
  if (ok && rule.titleIncludes) ok = titleMatches(ctx.title, rule.titleIncludes);
  return ok;
}

export function classify(ctx, rules) {
  if (!ctx || !Array.isArray(rules)) return null;
  const sorted = [...rules].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || (b.titleIncludes ? 1 : 0) - (a.titleIncludes ? 1 : 0));
  for (const r of sorted) if (matches(r, ctx)) return r;
  return null;
}
