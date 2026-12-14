// Trust score: pure code from the tool's stored facts. No AI, no database calls.
// Rules: CLAUDE.md "Trust score". Weights: config/trust_weights.json.
// Every part returns plain-English reasons and its source links, for the tap-to-open breakdown.
import { trustWeights, integrations, labelFor } from "@/lib/config";
import type { Tool, TrustPartId } from "@/lib/schema";

export type Source = { label: string; url: string };
export type TrustPart = {
  id: TrustPartId;
  label: string;
  /** 0–100, or null when the part is left out (no reviews). */
  score: number | null;
  weight: number;
  /** Someone researched this part (or we have data for it). False = "We haven't checked this yet". */
  checked: boolean;
  reasons: string[];
  sources: Source[];
};
export type Trust = {
  score: number;
  parts: TrustPart[];
  unverified: boolean;
  unverified_reasons: string[];
  /** Most parts haven't been researched yet. */
  limited_info: boolean;
};

const LABELS: Record<TrustPartId, string> = {
  vendor: "Is the company real?",
  privacy: "What happens to your data",
  pricing: "Are prices out in the open?",
  support: "Can you reach a person?",
  reviews: "What other owners say",
  works_with: "Works with common software",
};

const src = (label: string, url: string | null | undefined): Source[] => (url ? [{ label, url }] : []);

/** "https://get.nicejob.com/pricing" -> "nicejob.com" (the site, ignoring www./get./app. etc.). */
function siteOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parts = new URL(url).hostname.toLowerCase().split(".");
    return parts.slice(-2).join(".");
  } catch {
    return null;
  }
}
const software = (id: string) => labelFor(integrations, id);

export function computeTrust(tool: Tool, now = new Date()): Trust {
  const w = trustWeights;
  const checked = new Set(tool.checked ?? []);
  const parts: TrustPart[] = [];

  // ---------- vendor ----------
  {
    const v = tool.vendor;
    const reasons: string[] = [];
    let s = 0;
    if (v.verification_source_url) {
      s += 40;
      reasons.push("✓ We found outside proof the company exists.");
    } else reasons.push("⚠ We couldn't find outside proof the company exists.");
    if (v.founded_year) {
      const age = now.getFullYear() - v.founded_year;
      if (age >= 2) {
        s += 40;
        reasons.push(`✓ In business since ${v.founded_year}.`);
      } else {
        s += 20;
        reasons.push(`⚠ New company (started ${v.founded_year}).`);
      }
    } else reasons.push("⚠ We don't know when the company started.");
    if (v.hq_country) {
      s += 20;
      reasons.push(`✓ Based in ${v.hq_country}.`);
    } else reasons.push("⚠ We don't know where the company is based.");

    const host = tool.host_platform ? software(tool.host_platform) : null;
    if (tool.tool_kind === "marketplace_addon" && tool.marketplace_listing_url && host) {
      s = Math.min(100, s + w.marketplace_listing_vendor_bonus);
      reasons.push(`✓ Listed in the official ${host} app store. ${host} checked how it connects, not the company itself.`);
    }
    if (tool.tool_kind === "built_in_feature" && host) {
      reasons.unshift(`✓ Made by ${host}, which you already trust with your business.`);
    }
    parts.push({
      id: "vendor", label: LABELS.vendor, score: s, weight: w.vendor,
      checked: checked.has("vendor") || Boolean(v.verification_source_url || v.founded_year || v.hq_country),
      reasons,
      sources: [...src("Proof the company exists", v.verification_source_url), ...src("Listing in the app store", tool.marketplace_listing_url)],
    });
  }

  // ---------- privacy ----------
  {
    const reasons: string[] = [];
    let s = 0;
    if (tool.privacy_policy_url) {
      s += 40;
      reasons.push("✓ Has a privacy policy.");
    } else reasons.push("⚠ We couldn't find a privacy policy.");
    switch (tool.trains_on_customer_data) {
      case "no":
        s += 40;
        reasons.push("✓ Says it doesn't use your data to train its AI.");
        break;
      case "opt_out":
        s += 25;
        reasons.push("~ Uses your data to train its AI unless you turn it off.");
        break;
      case "yes":
        reasons.push("⚠ Uses your data (like calls or messages) to train its AI.");
        break;
      default:
        reasons.push("⚠ We couldn't tell whether it uses your data to train its AI.");
    }
    if (tool.security_certification === "soc2" || tool.security_certification === "iso27001") {
      s += 20;
      reasons.push(`✓ Has an outside security check (${tool.security_certification === "soc2" ? "SOC 2" : "ISO 27001"}).`);
    } else if (tool.security_certification === "none") reasons.push("~ No outside security check.");
    else reasons.push("~ We didn't find an outside security check.");
    parts.push({
      id: "privacy", label: LABELS.privacy, score: s, weight: w.privacy,
      checked: checked.has("privacy") || Boolean(tool.privacy_policy_url) || tool.trains_on_customer_data !== "unknown",
      reasons,
      sources: src("Privacy policy", tool.privacy_policy_url),
    });
  }

  // ---------- pricing ----------
  {
    const reasons: string[] = [];
    let s = 0;
    const hasPrice = tool.price_monthly_min_usd !== null;
    if (hasPrice && tool.pricing_source_url) {
      s = 100;
      reasons.push("✓ Prices are posted on their website.");
    } else if (hasPrice) {
      s = 50;
      reasons.push("~ We have a price but no link to where it's posted.");
    } else if (tool.pricing_model === "quote") {
      s = 40;
      reasons.push("~ You have to ask them for a price.");
    } else reasons.push("⚠ We couldn't find their prices.");
    parts.push({
      id: "pricing", label: LABELS.pricing, score: s, weight: w.pricing,
      checked: checked.has("pricing") || hasPrice || tool.pricing_model !== "unknown",
      reasons,
      sources: src("Pricing page", tool.pricing_source_url),
    });
  }

  // ---------- support ----------
  {
    const ch = new Set(tool.support_channels);
    const s = Math.min(100, (ch.has("phone") ? 50 : 0) + (ch.has("chat") ? 30 : 0) + (ch.has("email") ? 20 : 0));
    const isChecked = checked.has("support") || ch.size > 0;
    const ways = [ch.has("phone") && "phone", ch.has("chat") && "chat", ch.has("email") && "email"].filter(Boolean);
    const reasons = ways.length
      ? [`✓ You can reach them by ${ways.join(", ")}.`, ...(ch.has("phone") ? [] : ["~ No phone support listed."])]
      : [isChecked ? "⚠ We couldn't find a way to contact their support." : "~ We haven't checked their support yet."];
    parts.push({ id: "support", label: LABELS.support, score: s, weight: w.support, checked: isChecked, reasons, sources: [] });
  }

  // ---------- reviews ----------
  // Only ratings from an independent place count (G2, Capterra, an app store, Google…). A rating the
  // company posts on its own website, or one with no source, is shown but left out of the score.
  {
    const r = tool.review_rating;
    const n = tool.review_count ?? 0;
    const srcSite = siteOf(tool.review_source_url);
    const ownSites = [siteOf(tool.website_url), siteOf(tool.vendor.website_url)].filter(Boolean);
    const independent = !!srcSite && !ownSites.includes(srcSite);
    if (r === null) {
      parts.push({
        id: "reviews", label: LABELS.reviews, score: null, weight: w.reviews,
        checked: checked.has("reviews"),
        reasons: [checked.has("reviews") ? "~ No reviews yet, so we left this out of the score." : "~ We haven't found reviews yet, so we left this out of the score."],
        sources: [],
      });
    } else if (!independent) {
      parts.push({
        id: "reviews", label: LABELS.reviews, score: null, weight: w.reviews, checked: true,
        reasons: [
          srcSite
            ? `~ They show ${r} out of 5 stars${n ? ` from ${n.toLocaleString("en-US")} reviews` : ""} on their own website. We only count reviews from independent sites, so this isn't in the score.`
            : `~ We saw a ${r}-star rating but not where it came from, so it isn't in the score.`,
        ],
        sources: src("Where they show it", tool.review_source_url),
      });
    } else if (n <= 0) {
      parts.push({
        id: "reviews", label: LABELS.reviews, score: null, weight: w.reviews, checked: true,
        reasons: [`~ ${r} out of 5 stars, but we don't know how many reviews that's based on, so it isn't in the score.`],
        sources: src("Where the reviews are", tool.review_source_url),
      });
    } else {
      // More reviews count for more, on a log scale; full credit at reviews_full_credit_at (150).
      const full = w.reviews_full_credit_at;
      const s = Math.round((r / 5) * 100 * Math.min(1, Math.log10(n + 1) / Math.log10(full + 1)));
      parts.push({
        id: "reviews", label: LABELS.reviews, score: s, weight: w.reviews, checked: true,
        reasons: [
          `${r >= 4 ? "✓" : "~"} ${r} out of 5 stars from ${n.toLocaleString("en-US")} review${n === 1 ? "" : "s"} on ${srcSite}.`,
          ...(n < full ? [`~ Only ${n.toLocaleString("en-US")} review${n === 1 ? "" : "s"} so far, so this counts for less. Tools with ${full} or more get full credit.`] : []),
        ],
        sources: src("Where the reviews are", tool.review_source_url),
      });
    }
  }

  // ---------- works with ----------
  {
    const sw = tool.integrations.filter((x) => x !== "paper_none");
    const s = Math.min(100, 25 * sw.length);
    parts.push({
      id: "works_with", label: LABELS.works_with, score: s, weight: w.works_with,
      checked: checked.has("works_with") || sw.length > 0,
      reasons: sw.length
        ? [`✓ Works with ${sw.map(software).join(", ")}.`]
        : [checked.has("works_with") ? "⚠ Doesn't connect to common small-business software." : "~ We haven't checked what it connects to yet."],
      sources: [],
    });
  }

  // ---------- total: weighted average, re-normalized when reviews are left out ----------
  const counted = parts.filter((p) => p.score !== null);
  const totalWeight = counted.reduce((a, p) => a + p.weight, 0);
  const score = Math.round(counted.reduce((a, p) => a + (p.score as number) * p.weight, 0) / totalWeight);

  const vendorScore = parts.find((p) => p.id === "vendor")!.score as number;
  const unverified_reasons: string[] = [];
  if (vendorScore < w.unverified_vendor_threshold) unverified_reasons.push("We couldn't confirm enough about the company.");
  if (!tool.privacy_policy_url) unverified_reasons.push("We couldn't find a privacy policy.");

  return {
    score,
    parts,
    unverified: unverified_reasons.length > 0,
    unverified_reasons,
    limited_info: parts.filter((p) => !p.checked).length >= 3,
  };
}
