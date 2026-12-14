// GET /api/admin/businesses   POST: create a business (e.g. on behalf of an owner).
import { requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { listBusinesses, saveBusiness } from "@/lib/business";
import { BusinessInput } from "@/lib/schema";

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  return { businesses: await listBusinesses() };
});

export const POST = handle(async (req) => {
  await requireRole(req, ["admin"]);
  return { business: await saveBusiness(await readBody(req, BusinessInput), { source: "admin" }) };
});
