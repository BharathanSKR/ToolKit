// POST /api/classify: { text } -> { problems, software, business_type, method }. Public.
//   { text, kind: "business" } -> { business_type | null }: the closest type for a "Something else" description.
// Never fails because of the AI: falls back to keyword matching.
import { z } from "zod";
import { handle, readBody } from "@/lib/http";
import { classify, closestBusinessType } from "@/lib/classify";

export const maxDuration = 30;

export const POST = handle(async (req) => {
  const { text, kind } = await readBody(req, z.object({ text: z.string().min(1).max(1500), kind: z.enum(["problems", "business"]).optional() }));
  return kind === "business" ? closestBusinessType(text) : classify(text);
});
