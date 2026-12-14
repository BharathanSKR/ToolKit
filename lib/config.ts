// Reference lists and tunable weights. These are data, not code:
// edit the JSON files in /config to add an industry, category, or change a weight.
import businessTypes from "@/config/business_types.json";
import problemCategories from "@/config/problem_categories.json";
import integrations from "@/config/integrations.json";
import toolKinds from "@/config/tool_kinds.json";
import dataAccess from "@/config/data_access.json";
import budgets from "@/config/budgets.json";
import teamSizes from "@/config/team_sizes.json";
import trustWeights from "@/config/trust_weights.json";
import rankingWeights from "@/config/ranking_weights.json";
import setupOrder from "@/config/setup_order.json";
import dataFlowsConfig from "@/config/data_flows.json";

const dataFlows = dataFlowsConfig.flows;

export {
  businessTypes,
  problemCategories,
  integrations,
  toolKinds,
  dataAccess,
  budgets,
  teamSizes,
  trustWeights,
  rankingWeights,
  setupOrder,
  dataFlows,
};

type Labeled = { id: string; label: string };

/** Ids of a reference list, typed as a non-empty tuple for z.enum(). */
export function ids(list: Labeled[]): [string, ...string[]] {
  return list.map((x) => x.id) as [string, ...string[]];
}

/** Look up the owner-facing label for an id; falls back to the id itself. */
export function labelFor(list: Labeled[], id: string): string {
  return list.find((x) => x.id === id)?.label ?? id;
}
