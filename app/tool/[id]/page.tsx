// Tool detail page: what it does, what it costs, can I trust it, and how to get started.
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTool } from "@/lib/catalog";
import { computeTrust } from "@/lib/trust";
import { BRAND } from "@/lib/brand";
import { ToolDetail } from "@/components/ToolDetail";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const tool = await getTool((await params).id);
  return { title: tool ? `${tool.name} | ${BRAND.name}` : BRAND.name, description: tool?.one_line_description };
}

export default async function ToolPage({ params }: { params: Promise<{ id: string }> }) {
  const tool = await getTool((await params).id);
  if (!tool || tool.status === "pending") notFound();
  const { explanations: _e, ...rest } = tool;
  void _e;
  return <ToolDetail tool={rest} trust={computeTrust(tool)} />;
}
