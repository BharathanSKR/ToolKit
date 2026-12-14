// GET /api/admin/tools, every tool.   POST, create/replace a tool directly (admin edits skip the queue).
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { handle, readBody } from "@/lib/http";
import { listTools, saveTool } from "@/lib/catalog";

export const GET = handle(async (req) => {
  await requireRole(req, ["admin"]);
  return { tools: await listTools() };
});

export const POST = handle(async (req) => {
  const admin = await requireRole(req, ["admin"]);
  const body = await readBody(req, z.record(z.string(), z.unknown()));
  const tool = { status: "published", last_verified: new Date().toISOString().slice(0, 10), verified_by: admin.email, ...body };
  return { tool: await saveTool(tool, { source: "admin" }) };
});
