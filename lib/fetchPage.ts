// Fetch a web page on the server and reduce it to readable text plus its links.
// Plain code, no AI.

export type Link = { url: string; text: string };
export type Page = { url: string; text: string; links: Link[] };

const UA = "Mozilla/5.0 (compatible; AIToolFinder/0.1; small-business tool directory)";

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
  "&mdash;": "-", "&ndash;": "–", "&rsquo;": "'", "&lsquo;": "'", "&rdquo;": '"', "&ldquo;": '"', "&hellip;": "…",
};
function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&[a-z]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? m);
}

export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractLinks(html: string, baseUrl: string): Link[] {
  const out: Link[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const url = new URL(decode(m[1]), baseUrl).toString();
      if (!url.startsWith("http") || seen.has(url)) continue;
      seen.add(url);
      out.push({ url, text: htmlToText(m[2]).slice(0, 80) });
    } catch {
      /* bad href */
    }
  }
  return out;
}

export async function fetchPage(url: string, maxChars: number, timeoutMs = 15_000): Promise<Page> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html") && !type.includes("text")) throw new Error(`not a web page (${type})`);
  const html = await res.text();
  const finalUrl = res.url || url;
  return { url: finalUrl, text: htmlToText(html).slice(0, maxChars), links: extractLinks(html, finalUrl) };
}

/** "https://get.nicejob.com/pricing" -> "nicejob.com" (good enough for de-duplication). */
export function rootDomain(url: string): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    const parts = host.split(".");
    // keep 3 labels for things like example.co.uk
    if (parts.length > 2 && parts[parts.length - 2].length <= 3 && parts[parts.length - 1].length === 2)
      return parts.slice(-3).join(".");
    return parts.slice(-2).join(".");
  } catch {
    return null;
  }
}
