// GET /api/vendor/lookup?url=https://…: is this company already listed? Public (used on the
// sign-up form before an account exists). Only reveals what's already public on the site.
import { HttpError } from "@/lib/auth";
import { handle } from "@/lib/http";
import { lookupVendor } from "@/lib/vendorPortal";

export const GET = handle(async (req) => {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    new URL(url);
  } catch {
    throw new HttpError(400, "That doesn't look like a website address.");
  }
  if (!/\.[a-z]{2,}/i.test(url)) throw new HttpError(400, "That doesn't look like a website address.");
  return lookupVendor(url);
});
