// POST /api/admin/extract: { url, pasted_text? } -> AI-prefilled draft queued as an add_tool request.
import { z } from "zod";
import { HttpError, requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { extractTool } from "@/lib/extract";
import { createRequest } from "@/lib/requests";
import { findToolByUrl } from "@/lib/catalog";

export const maxDuration = 60;

const Body = z.object({ url: z.string().url(), pasted_text: z.string().max(60000).optional() });

export const POST = handle(async (req) => {
  const admin = await requireRole(req, ["admin"]);
  const body = await readBody(req, Body);
  const listed = await findToolByUrl(body.url);
  if (listed) return { status: "exists", tool: { id: listed.id, name: listed.name }, message: "This tool is already listed." };
  const ex = await extractTool(body.url, { pastedText: body.pasted_text });
  if (!ex.ok) throw new HttpError(422, ex.error);
  const requestId = await createRequest({
    type: "add_tool",
    origin: "admin_url",
    payload: ex.draft,
    notes: ex.notes,
    sourceUrl: body.url,
    candidateName: ex.draft.name,
    submittedBy: admin.userId,
  });
  return { status: "queued", request_id: requestId, draft: ex.draft, notes: ex.notes };
});
