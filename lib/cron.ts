// Scheduled jobs (Vercel Cron) are OFF until both are set in the Vercel project's environment:
//   CRON_ENABLED=true
//   CRON_SECRET=<any long random string>   (Vercel sends it as "Authorization: Bearer <secret>")
// While off, the job routes answer "skipped" and make no AI calls.

export function cronGate(req: Request): { ok: true } | { ok: false; status: number; body: Record<string, unknown> } {
  if (process.env.CRON_ENABLED !== "true") {
    return { ok: false, status: 200, body: { skipped: true, reason: "Scheduled jobs are turned off (set CRON_ENABLED=true to turn them on)." } };
  }
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return { ok: false, status: 401, body: { error: "Not allowed." } };
  }
  return { ok: true };
}
