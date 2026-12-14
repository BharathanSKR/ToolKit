// Mapping between the Tool shape (lib/schema.ts) and database rows.
// CORE_COLUMNS become real columns; the rest goes into tools.details (jsonb).
import { CORE_COLUMNS, type Tool, type Vendor } from "@/lib/schema";

export type ToolSource = "csv" | "admin" | "vendor" | "discovery";

export type ToolRow = {
  id: string;
  vendor_id: string;
  source: ToolSource;
  details: Record<string, unknown>;
  explanations?: Record<string, string>;
  [col: string]: unknown;
};

export type VendorRow = Vendor & { id: string };

const CORE = new Set<string>(CORE_COLUMNS);

export function toRow(tool: Tool, vendorId: string, source: ToolSource): ToolRow {
  const row: ToolRow = { id: tool.id, vendor_id: vendorId, source, details: {} };
  for (const [key, value] of Object.entries(tool)) {
    if (key === "vendor") continue;
    if (CORE.has(key)) row[key] = value;
    else row.details[key] = value;
  }
  return row;
}

/** Rebuild a Tool (plus its vendor and cached explanations) from a joined row. */
export function fromRow(row: ToolRow & { vendors: VendorRow }): Tool & {
  vendor_id: string;
  explanations: Record<string, string>;
} {
  const { details, vendors, explanations, source: _source, created_at: _c, updated_at: _u, ...core } = row;
  void _source;
  void _c;
  void _u;
  const { id: _vid, ...vendor } = vendors;
  void _vid;
  return {
    ...(details as object),
    ...core,
    vendor,
    explanations: explanations ?? {},
  } as Tool & { vendor_id: string; explanations: Record<string, string> };
}
