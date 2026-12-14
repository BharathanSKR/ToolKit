// Small helpers so every API route answers the same way:
//   success -> 200 { ...data }      failure -> status { error: "plain message", ...extra }
import { NextResponse } from "next/server";
import type { z } from "zod";
import { HttpError } from "@/lib/auth";

export async function readBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "The request wasn't valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`);
    throw new HttpError(400, "Some fields need fixing.", { fields });
  }
  return parsed.data;
}

/** Wrap a route handler: turns HttpError into a clean JSON response and hides internal errors. */
export function handle<A extends unknown[]>(fn: (req: Request, ...rest: A) => Promise<unknown>) {
  return async (req: Request, ...rest: A) => {
    try {
      const data = await fn(req, ...rest);
      return NextResponse.json(data ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}
