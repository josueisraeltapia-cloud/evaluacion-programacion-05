import type { Part } from "./inventree";

export interface KitCostSummary {
  kitName: string;
  itemCount: number;
  cumulativeCost: number;
  cumulativePrice: number;
  items: string[];
}

export interface MissingDependencyIssue {
  partName: string;
  partId: number;
  missingDeps: { name: string; reason: "not_in_catalog" | "out_of_stock" }[];
}

export interface ImpactedItem {
  missingInput: string;
  affectedParts: string[];
}

export interface InventoryAnalysis {
  belowMinimum: Part[];
  outOfStock: Part[];
  totalInventoryCost: number;
  kitCosts: KitCostSummary[];
  missingDependencies: MissingDependencyIssue[];
  circularDependencies: string[][];
  impactAnalysis: ImpactedItem[];
}

/**
 * Analyzes inventory parts for stock alerts, kit costs, missing/circular dependencies, and impact.
 */
export function analyzeInventory(parts: Part[]): InventoryAnalysis {
  const byName = new Map<string, Part>();
  for (const p of parts) {
    byName.set(p.name.toLowerCase(), p);
  }

  // 1. Below minimum & 2. Out of stock
  const outOfStock = parts.filter((p) => (p.in_stock ?? 0) <= 0);
  const belowMinimum = parts.filter(
    (p) => (p.in_stock ?? 0) > 0 && p.minimum_stock !== undefined && (p.in_stock ?? 0) <= p.minimum_stock
  );

  // 3. Individual & total inventory cost
  const totalInventoryCost = parts.reduce(
    (sum, p) => sum + (p.cost ?? 0) * (p.in_stock ?? 0),
    0
  );

  // 4. Cumulative cost of kits / packages
  const kitMap = new Map<string, KitCostSummary>();
  for (const p of parts) {
    for (const kit of p.kits ?? []) {
      const existing = kitMap.get(kit) ?? {
        kitName: kit,
        itemCount: 0,
        cumulativeCost: 0,
        cumulativePrice: 0,
        items: [],
      };
      existing.itemCount += 1;
      existing.cumulativeCost += p.cost ?? 0;
      existing.cumulativePrice += p.price ?? 0;
      existing.items.push(p.name);
      kitMap.set(kit, existing);
    }
  }
  const kitCosts = Array.from(kitMap.values()).sort((a, b) =>
    a.kitName.localeCompare(b.kitName)
  );

  // Helper to resolve dependency name to a Part
  const resolveDep = (depName: string): Part | undefined => {
    const lower = depName.toLowerCase();
    if (byName.has(lower)) return byName.get(lower);
    return parts.find((p) => p.name.toLowerCase().includes(lower));
  };

  // 5. Missing dependencies (not in catalog or out of stock)
  const missingDependencies: MissingDependencyIssue[] = [];
  for (const p of parts) {
    const missingDeps: MissingDependencyIssue["missingDeps"] = [];
    for (const dep of p.dependencies ?? []) {
      const target = resolveDep(dep);
      if (!target) {
        missingDeps.push({ name: dep, reason: "not_in_catalog" });
      } else if ((target.in_stock ?? 0) <= 0) {
        missingDeps.push({ name: target.name, reason: "out_of_stock" });
      }
    }
    if (missingDeps.length > 0) {
      missingDependencies.push({
        partName: p.name,
        partId: p.pk,
        missingDeps,
      });
    }
  }

  // 6. Circular dependencies (DFS cycle detection)
  const circularDependencies: string[][] = [];
  const state = new Map<string, "visiting" | "visited">();
  const stack: string[] = [];

  const dfs = (partName: string) => {
    const key = partName.toLowerCase();
    if (state.get(key) === "visited") return;
    if (state.get(key) === "visiting") {
      const idx = stack.findIndex((s) => s.toLowerCase() === key);
      if (idx !== -1) {
        circularDependencies.push([...stack.slice(idx), partName]);
      }
      return;
    }

    state.set(key, "visiting");
    stack.push(partName);

    const part = resolveDep(partName);
    for (const dep of part?.dependencies ?? []) {
      const resolved = resolveDep(dep);
      if (resolved) dfs(resolved.name);
    }

    stack.pop();
    state.set(key, "visited");
  };

  for (const p of parts) {
    if (!state.has(p.name.toLowerCase())) {
      dfs(p.name);
    }
  }

  // 7. Impact analysis: which other items are affected when an input is missing (out of stock)
  const impactMap = new Map<string, Set<string>>();
  for (const p of parts) {
    for (const dep of p.dependencies ?? []) {
      const target = resolveDep(dep);
      if (target && (target.in_stock ?? 0) <= 0) {
        if (!impactMap.has(target.name)) {
          impactMap.set(target.name, new Set());
        }
        impactMap.get(target.name)!.add(p.name);
      }
    }
  }
  const impactAnalysis: ImpactedItem[] = Array.from(impactMap.entries()).map(
    ([missingInput, affected]) => ({
      missingInput,
      affectedParts: Array.from(affected),
    })
  );

  return {
    belowMinimum,
    outOfStock,
    totalInventoryCost,
    kitCosts,
    missingDependencies,
    circularDependencies,
    impactAnalysis,
  };
}
