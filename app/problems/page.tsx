// The problems question is now step 1 of /start. Old links land there with their answers kept.
import { redirect } from "next/navigation";

export default async function ProblemsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) for (const x of Array.isArray(v) ? v : [v]) sp.append(k, x);
  sp.set("step", "1");
  redirect(`/start?${sp.toString()}`);
}
