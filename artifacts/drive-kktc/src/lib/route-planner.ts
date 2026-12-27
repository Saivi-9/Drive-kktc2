export type RouteDifficulty = "Easy" | "Moderate" | "Challenging";
export type QuickRouteFilter = "all" | "short" | "family" | "coast" | "free";
export type DayPlanPace = "relaxed" | "balanced" | "packed" | "multi-day";
export type RouteSortOption =
  | "recommended"
  | "shortest-drive"
  | "shortest-distance"
  | "easiest"
  | "most-stops";

export interface StopFeeBreakdown {
  totalStops: number;
  freeStops: number;
  paidStops: number;
  freeRatio: number;
}

export interface EntryFeeRange {
  minTry: number;
  maxTry: number;
  parsedPaidStops: number;
  unpricedPaidStops: number;
}

export interface CategoryCoverage {
  category: string;
  count: number;
}

export interface ActiveTimeBreakdown {
  drivingHours: number;
  walkingHours: number;
  drivingSharePercent: number;
  walkingSharePercent: number;
}

export type TimeBudgetStatus = "empty" | "under_budget" | "near_limit" | "over_budget";

export interface PlannerTimeBudgetCheck {
  totalActiveHours: number;
  maxHoursPerDay: number;
  remainingHours: number;
  overageHours: number;
  utilizationPercent: number;
  status: TimeBudgetStatus;
}

export interface DayPlanCostSummary {
  totalDistanceKm: number;
  estimatedFuelLiters: number;
  estimatedFuelCost: number;
  minEntryFeeTry: number;
  maxEntryFeeTry: number;
  freeStops: number;
  paidStops: number;
}

export interface DayPlanDifficultyMix {
  easyCount: number;
  moderateCount: number;
  challengingCount: number;
  peakDifficulty: RouteDifficulty | null;
  isBeginnerFriendly: boolean;
}

export interface DayPlanFuelRangeSummary {
  totalDistanceKm: number;
  tankRangeKm: number;
  tankUsagePercent: number;
  refuelStopsRecommended: number;
  rangeStatus: "empty" | "comfortable" | "refuel-advised";
}

export interface DayPlanStopDensitySummary {
  routeCount: number;
  totalStops: number;
  averageStopsPerRoute: number;
  stopsPer100Km: number;
  pacingDensity: "empty" | "light" | "balanced" | "dense";
}

export interface DayBucket<T extends PlannerRouteLike = PlannerRouteLike> {
  dayNumber: number;
  routes: T[];
  totalStops: number;
  totalDistanceKm: number;
  totalActiveHours: number;
}

export interface DayPlanShareOptions extends FuelEstimateOptions {
  maxHoursPerDay?: number;
}

export interface FuelEstimateOptions {
  consumptionLitersPer100Km?: number;
  fuelPricePerLiter?: number;
}

export interface FuelEstimate {
  estimatedLiters: number;
  estimatedCost: number;
}

export interface PlannerStopLike {
  entryFee: string;
}

export interface PlannerRouteLike {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  category: readonly string[];
  difficulty: RouteDifficulty;
  distanceKm: number;
  drivingTimeHours: number;
  walkingTimeHours: number;
  stops: readonly PlannerStopLike[];
}

export interface DayPlanSummary {
  routeCount: number;
  totalStops: number;
  totalDistanceKm: number;
  totalDrivingHours: number;
  totalWalkingHours: number;
  totalActiveHours: number;
  maxDifficulty: RouteDifficulty | null;
  isFullDayRecommended: boolean;
}

export interface RouteFilterCriteria {
  searchQuery?: string;
  category?: string;
  difficulty?: string;
  quickFilter?: QuickRouteFilter;
  savedOnly?: boolean;
  isFavorite?: (routeId: string) => boolean;
}

const DIFFICULTY_RANK: Record<RouteDifficulty, number> = {
  Easy: 1,
  Moderate: 2,
  Challenging: 3,
};

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Toggle a route ID in a day-planner shortlist while ignoring blank IDs and preventing duplicates.
 */
export function toggleRouteSelection(selectedIds: readonly string[], routeId: string): string[] {
  const normalizedId = routeId.trim();
  if (!normalizedId) return [...selectedIds];
  return selectedIds.includes(normalizedId)
    ? selectedIds.filter((id) => id !== normalizedId)
    : [...selectedIds, normalizedId];
}

/**
 * Filter persisted route IDs to unique, non-empty IDs that exist in the active catalog.
 */
export function sanitizeSelectedRouteIds(raw: unknown, validRouteIds: readonly string[]): string[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set(validRouteIds);
  const seen = new Set<string>();
  const sanitized: string[] = [];

  for (const item of raw) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id || !validSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    sanitized.push(id);
  }
  return sanitized;
}

/**
 * Aggregate distance, driving/walking hours, stop counts, and peak difficulty for selected routes.
 */
export function summarizeDayPlan(selectedRoutes: readonly PlannerRouteLike[]): DayPlanSummary {
  if (selectedRoutes.length === 0) {
    return {
      routeCount: 0,
      totalStops: 0,
      totalDistanceKm: 0,
      totalDrivingHours: 0,
      totalWalkingHours: 0,
      totalActiveHours: 0,
      maxDifficulty: null,
      isFullDayRecommended: false,
    };
  }

  let totalStops = 0;
  let totalDistanceKm = 0;
  let totalDrivingHours = 0;
  let totalWalkingHours = 0;
  let maxDifficulty: RouteDifficulty = selectedRoutes[0].difficulty;

  for (const route of selectedRoutes) {
    totalStops += route.stops.length;
    totalDistanceKm += route.distanceKm;
    totalDrivingHours += route.drivingTimeHours;
    totalWalkingHours += route.walkingTimeHours;
    if (DIFFICULTY_RANK[route.difficulty] > DIFFICULTY_RANK[maxDifficulty]) {
      maxDifficulty = route.difficulty;
    }
  }

  const roundedDriving = roundOneDecimal(totalDrivingHours);
  const roundedWalking = roundOneDecimal(totalWalkingHours);
  const roundedActive = roundOneDecimal(totalDrivingHours + totalWalkingHours);

  return {
    routeCount: selectedRoutes.length,
    totalStops,
    totalDistanceKm: roundOneDecimal(totalDistanceKm),
    totalDrivingHours: roundedDriving,
    totalWalkingHours: roundedWalking,
    totalActiveHours: roundedActive,
    maxDifficulty,
    isFullDayRecommended: selectedRoutes.length === 1 || roundedActive <= 8,
  };
}

/**
 * Filter routes by search text, category, difficulty, saved status, and quick-filter presets.
 */
export function filterRoutesByQuery<T extends PlannerRouteLike>(
  catalog: readonly T[],
  criteria: RouteFilterCriteria,
): T[] {
  const query = (criteria.searchQuery ?? "").trim().toLowerCase();
  const category = criteria.category ?? "all";
  const difficulty = criteria.difficulty ?? "all";
  const quickFilter = criteria.quickFilter ?? "all";
  const savedOnly = Boolean(criteria.savedOnly);
  const isFavorite = criteria.isFavorite;

  return catalog.filter((route) => {
    if (savedOnly && !(isFavorite ? isFavorite(route.id) : false)) {
      return false;
    }

    const matchesSearch =
      !query ||
      route.title.toLowerCase().includes(query) ||
      route.tagline.toLowerCase().includes(query);

    const matchesCategory = category === "all" || route.category.includes(category);
    const matchesDifficulty = difficulty === "all" || route.difficulty === difficulty;
    const matchesQuick =
      quickFilter === "all" ||
      (quickFilter === "short" && route.drivingTimeHours <= 2.5) ||
      (quickFilter === "family" && route.category.includes("Family Friendly")) ||
      (quickFilter === "coast" && route.category.includes("Coastline")) ||
      (quickFilter === "free" &&
        route.stops.some((stop) => stop.entryFee.toLowerCase().includes("free")));

    return matchesSearch && matchesCategory && matchesDifficulty && matchesQuick;
  });
}

/**
 * Return a non-mutating copy of the route catalog sorted according to the requested planner ordering.
 */
export function sortRoutesForPlanner<T extends PlannerRouteLike>(
  catalog: readonly T[],
  sortBy: RouteSortOption,
): T[] {
  const copy = [...catalog];
  if (sortBy === "recommended") {
    return copy;
  }

  return copy.sort((a, b) => {
    switch (sortBy) {
      case "shortest-drive":
        return a.drivingTimeHours - b.drivingTimeHours || a.distanceKm - b.distanceKm;
      case "shortest-distance":
        return a.distanceKm - b.distanceKm || a.drivingTimeHours - b.drivingTimeHours;
      case "easiest":
        return DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.drivingTimeHours - b.drivingTimeHours;
      case "most-stops":
        return b.stops.length - a.stops.length || a.drivingTimeHours - b.drivingTimeHours;
    }
  });
}

/**
 * Estimate fuel consumption (litres) and cost for a total driving distance in kilometres.
 */
export function estimateRouteFuel(
  totalDistanceKm: number,
  options: FuelEstimateOptions = {},
): FuelEstimate {
  const safeDistance = Number.isFinite(totalDistanceKm) && totalDistanceKm > 0 ? totalDistanceKm : 0;
  const consumption =
    options.consumptionLitersPer100Km !== undefined &&
    Number.isFinite(options.consumptionLitersPer100Km) &&
    options.consumptionLitersPer100Km > 0
      ? options.consumptionLitersPer100Km
      : 7.5;
  const price =
    options.fuelPricePerLiter !== undefined &&
    Number.isFinite(options.fuelPricePerLiter) &&
    options.fuelPricePerLiter >= 0
      ? options.fuelPricePerLiter
      : 1.45;

  const liters = (safeDistance / 100) * consumption;
  return {
    estimatedLiters: roundOneDecimal(liters),
    estimatedCost: Math.round(liters * price * 100) / 100,
  };
}

/**
 * Suggest the next unselected route that fits within a comfortable daily active-hours budget.
 */
export function getNextRecommendedRoute<T extends PlannerRouteLike>(
  catalog: readonly T[],
  selectedIds: readonly string[],
  maxTotalActiveHours = 8,
): T | null {
  const selectedSet = new Set(selectedIds.map((id) => id.trim()).filter(Boolean));
  const currentActiveHours = catalog
    .filter((route) => selectedSet.has(route.id))
    .reduce((sum, route) => sum + route.drivingTimeHours + route.walkingTimeHours, 0);

  const safeMaxHours = Number.isFinite(maxTotalActiveHours) && maxTotalActiveHours > 0 ? maxTotalActiveHours : 8;
  const candidates = catalog.filter((route) => {
    if (selectedSet.has(route.id)) return false;
    const candidateActiveHours = route.drivingTimeHours + route.walkingTimeHours;
    return currentActiveHours + candidateActiveHours <= safeMaxHours;
  });

  if (candidates.length === 0) return null;

  return candidates.sort(
    (a, b) =>
      b.stops.length - a.stops.length ||
      a.drivingTimeHours + a.walkingTimeHours - (b.drivingTimeHours + b.walkingTimeHours),
  )[0];
}

/**
 * Count free versus paid stops across the selected routes in a day plan.
 */
export function countFreeAndPaidStops(selectedRoutes: readonly PlannerRouteLike[]): StopFeeBreakdown {
  let totalStops = 0;
  let freeStops = 0;

  for (const route of selectedRoutes) {
    for (const stop of route.stops) {
      totalStops += 1;
      if (stop.entryFee.trim().toLowerCase().includes("free")) {
        freeStops += 1;
      }
    }
  }

  const paidStops = totalStops - freeStops;
  const freeRatio = totalStops > 0 ? Math.round((freeStops / totalStops) * 100) / 100 : 0;

  return {
    totalStops,
    freeStops,
    paidStops,
    freeRatio,
  };
}

/**
 * Classify the overall daily pacing tier from total active driving + walking hours.
 */
export function classifyDayPlanPace(totalActiveHours: number): DayPlanPace {
  if (!Number.isFinite(totalActiveHours) || totalActiveHours <= 4) {
    return "relaxed";
  }
  if (totalActiveHours <= 7) {
    return "balanced";
  }
  if (totalActiveHours <= 9) {
    return "packed";
  }
  return "multi-day";
}

/**
 * Estimate how many comfortable travel days are needed for the combined active hours.
 */
export function estimateRecommendedTripDays(totalActiveHours: number, maxHoursPerDay = 7): number {
  if (!Number.isFinite(totalActiveHours) || totalActiveHours <= 0) {
    return 0;
  }
  const safeHoursPerDay =
    Number.isFinite(maxHoursPerDay) && maxHoursPerDay > 0 ? maxHoursPerDay : 7;
  return Math.ceil(totalActiveHours / safeHoursPerDay);
}

/**
 * Partition selected routes sequentially into day buckets without exceeding the daily active-hours budget
 * (a single route exceeding the budget is placed in its own day bucket).
 */
export function splitDayPlanIntoDays<T extends PlannerRouteLike>(
  selectedRoutes: readonly T[],
  maxHoursPerDay = 7,
): DayBucket<T>[] {
  if (selectedRoutes.length === 0) {
    return [];
  }

  const safeBudget = Number.isFinite(maxHoursPerDay) && maxHoursPerDay > 0 ? maxHoursPerDay : 7;
  const buckets: DayBucket<T>[] = [];
  let currentRoutes: T[] = [];
  let currentStops = 0;
  let currentDistance = 0;
  let currentActiveHours = 0;

  const flushBucket = () => {
    if (currentRoutes.length === 0) return;
    buckets.push({
      dayNumber: buckets.length + 1,
      routes: currentRoutes,
      totalStops: currentStops,
      totalDistanceKm: roundOneDecimal(currentDistance),
      totalActiveHours: roundOneDecimal(currentActiveHours),
    });
    currentRoutes = [];
    currentStops = 0;
    currentDistance = 0;
    currentActiveHours = 0;
  };

  for (const route of selectedRoutes) {
    const routeActiveHours = route.drivingTimeHours + route.walkingTimeHours;
    if (currentRoutes.length > 0 && currentActiveHours + routeActiveHours > safeBudget) {
      flushBucket();
    }
    currentRoutes.push(route);
    currentStops += route.stops.length;
    currentDistance += route.distanceKm;
    currentActiveHours += routeActiveHours;
  }

  flushBucket();
  return buckets;
}

/**
 * Format a plain-text itinerary summary for clipboard sharing or printable notes.
 */
export function formatDayPlanShareText(
  selectedRoutes: readonly PlannerRouteLike[],
  options: DayPlanShareOptions = {},
): string {
  if (selectedRoutes.length === 0) {
    return "Drive KKTC Day Plan\nNo routes selected.";
  }

  const summary = summarizeDayPlan(selectedRoutes);
  const fuel = estimateRouteFuel(summary.totalDistanceKm, options);
  const fees = countFreeAndPaidStops(selectedRoutes);
  const pace = classifyDayPlanPace(summary.totalActiveHours);
  const days = splitDayPlanIntoDays(selectedRoutes, options.maxHoursPerDay);

  const lines: string[] = [
    `Drive KKTC Day Plan (${summary.routeCount} route${summary.routeCount > 1 ? "s" : ""})`,
    `Distance: ${summary.totalDistanceKm} km | Active time: ${summary.totalActiveHours.toFixed(1)} hrs | Pace: ${pace}`,
    `Stops: ${summary.totalStops} (${fees.freeStops} free, ${fees.paidStops} paid) | Est. fuel: ~${fuel.estimatedLiters.toFixed(1)} L`,
    "",
  ];

  if (days.length > 1) {
    lines.push(`Suggested ${days.length}-day split:`);
    for (const bucket of days) {
      const titles = bucket.routes.map((route) => route.title).join(", ");
      lines.push(
        `Day ${bucket.dayNumber}: ${titles} (${bucket.totalDistanceKm} km, ${bucket.totalActiveHours.toFixed(1)} hrs)`,
      );
    }
  } else {
    lines.push("Selected routes:");
    selectedRoutes.forEach((route, idx) => {
      lines.push(`${idx + 1}. ${route.title} (${route.distanceKm} km, ${route.difficulty})`);
    });
  }

  return lines.join("\n");
}

/**
 * Move a selected route ID one position up or down without mutating the input array.
 */
export function reorderSelectedRouteIds(
  selectedIds: readonly string[],
  routeId: string,
  direction: "up" | "down",
): string[] {
  const normalizedId = routeId.trim();
  const index = selectedIds.indexOf(normalizedId);
  if (index === -1) return [...selectedIds];

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= selectedIds.length) {
    return [...selectedIds];
  }

  const next = [...selectedIds];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next;
}

/**
 * Estimate cumulative TRY entry-fee bounds from stop fee strings across selected routes.
 */
export function estimateEntryFeeRange(selectedRoutes: readonly PlannerRouteLike[]): EntryFeeRange {
  let minTry = 0;
  let maxTry = 0;
  let parsedPaidStops = 0;
  let unpricedPaidStops = 0;

  for (const route of selectedRoutes) {
    for (const stop of route.stops) {
      const normalized = stop.entryFee.trim().toLowerCase();
      if (!normalized || normalized.includes("free")) {
        continue;
      }

      const matches = normalized.match(/\d+(?:\.\d+)?/g);
      if (!matches || matches.length === 0) {
        unpricedPaidStops += 1;
        continue;
      }

      const amounts = matches
        .map((token) => Number.parseFloat(token))
        .filter((value) => Number.isFinite(value) && value >= 0);

      if (amounts.length === 0) {
        unpricedPaidStops += 1;
        continue;
      }

      parsedPaidStops += 1;
      minTry += Math.min(...amounts);
      maxTry += Math.max(...amounts);
    }
  }

  return {
    minTry: Math.round(minTry),
    maxTry: Math.round(maxTry),
    parsedPaidStops,
    unpricedPaidStops,
  };
}

/**
 * Count how many times each category appears across selected routes, sorted by frequency then name.
 */
export function summarizeRouteCategories(
  selectedRoutes: readonly PlannerRouteLike[],
): CategoryCoverage[] {
  const counts = new Map<string, number>();

  for (const route of selectedRoutes) {
    for (const rawCategory of route.category) {
      const category = rawCategory.trim();
      if (!category) continue;
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

/**
 * Compute driving vs. walking hours and percentage breakdown for selected routes.
 */
export function calculateActiveTimeBreakdown(
  selectedRoutes: readonly PlannerRouteLike[],
): ActiveTimeBreakdown {
  const summary = summarizeDayPlan(selectedRoutes);
  const total = summary.totalDrivingHours + summary.totalWalkingHours;
  if (total <= 0) {
    return {
      drivingHours: 0,
      walkingHours: 0,
      drivingSharePercent: 0,
      walkingSharePercent: 0,
    };
  }

  const drivingSharePercent = Math.round((summary.totalDrivingHours / total) * 100);
  return {
    drivingHours: summary.totalDrivingHours,
    walkingHours: summary.totalWalkingHours,
    drivingSharePercent,
    walkingSharePercent: 100 - drivingSharePercent,
  };
}

/**
 * Build a shareable /planner path (or full URL when origin is provided) encoding selected route IDs.
 */
export function buildPlannerShareUrl(selectedIds: readonly string[], origin?: string): string {
  const uniqueIds: string[] = [];
  const seen = new Set<string>();
  for (const rawId of selectedIds) {
    const id = rawId.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    uniqueIds.push(id);
  }

  const trimmedOrigin = origin?.trim().replace(/\/+$/, "");
  const basePath = trimmedOrigin ? `${trimmedOrigin}/planner` : "/planner";
  if (uniqueIds.length === 0) {
    return basePath;
  }

  const params = new URLSearchParams({ routes: uniqueIds.join(",") });
  return `${basePath}?${params.toString()}`;
}

/**
 * Parse and validate comma-separated ?routes=... IDs from a URL search string.
 */
export function parsePlannerShareQuery(
  search: string,
  validRouteIds: readonly string[],
): string[] {
  const normalized = search.trim().replace(/^\?/, "");
  if (!normalized) return [];
  const rawRoutes = new URLSearchParams(normalized).get("routes");
  if (!rawRoutes) return [];
  return sanitizeSelectedRouteIds(rawRoutes.split(","), validRouteIds);
}

/**
 * Evaluate how selected routes fit against a daily active-hour budget.
 */
export function checkDayPlanTimeBudget(
  selectedRoutes: readonly PlannerRouteLike[],
  maxHoursPerDay = 8,
): PlannerTimeBudgetCheck {
  const budget = maxHoursPerDay > 0 && Number.isFinite(maxHoursPerDay) ? roundOneDecimal(maxHoursPerDay) : 8;
  const { totalActiveHours } = summarizeDayPlan(selectedRoutes);

  if (selectedRoutes.length === 0 || totalActiveHours <= 0) {
    return {
      totalActiveHours: 0,
      maxHoursPerDay: budget,
      remainingHours: budget,
      overageHours: 0,
      utilizationPercent: 0,
      status: "empty",
    };
  }

  const remainingHours = roundOneDecimal(Math.max(0, budget - totalActiveHours));
  const overageHours = roundOneDecimal(Math.max(0, totalActiveHours - budget));
  const utilizationPercent = Math.round((totalActiveHours / budget) * 100);
  const status: TimeBudgetStatus =
    totalActiveHours > budget
      ? "over_budget"
      : utilizationPercent >= 80
        ? "near_limit"
        : "under_budget";

  return {
    totalActiveHours,
    maxHoursPerDay: budget,
    remainingHours,
    overageHours,
    utilizationPercent,
    status,
  };
}

/**
 * Combine fuel estimate, entry-fee range, and free/paid stop counts into a single cost overview.
 */
export function estimateDayPlanCostSummary(
  selectedRoutes: readonly PlannerRouteLike[],
  options: FuelEstimateOptions = {},
): DayPlanCostSummary {
  const { totalDistanceKm } = summarizeDayPlan(selectedRoutes);
  const fuel = estimateRouteFuel(totalDistanceKm, options);
  const fees = estimateEntryFeeRange(selectedRoutes);
  const stopCounts = countFreeAndPaidStops(selectedRoutes);

  return {
    totalDistanceKm,
    estimatedFuelLiters: fuel.estimatedLiters,
    estimatedFuelCost: fuel.estimatedCost,
    minEntryFeeTry: fees.minTry,
    maxEntryFeeTry: fees.maxTry,
    freeStops: stopCounts.freeStops,
    paidStops: stopCounts.paidStops,
  };
}

/**
 * Summarize route counts by difficulty tier and report whether the shortlist stays beginner-friendly.
 */
export function summarizeDayPlanDifficultyMix(
  selectedRoutes: readonly PlannerRouteLike[],
): DayPlanDifficultyMix {
  let easyCount = 0;
  let moderateCount = 0;
  let challengingCount = 0;
  let peakDifficulty: RouteDifficulty | null = null;

  for (const route of selectedRoutes) {
    if (route.difficulty === "Easy") easyCount += 1;
    else if (route.difficulty === "Moderate") moderateCount += 1;
    else challengingCount += 1;

    if (!peakDifficulty || DIFFICULTY_RANK[route.difficulty] > DIFFICULTY_RANK[peakDifficulty]) {
      peakDifficulty = route.difficulty;
    }
  }

  return {
    easyCount,
    moderateCount,
    challengingCount,
    peakDifficulty,
    isBeginnerFriendly: selectedRoutes.length > 0 && challengingCount === 0,
  };
}

/**
 * Estimate cumulative distance against a standard rental fuel tank range and flag when a refuel stop is advised.
 */
export function estimateDayPlanFuelRange(
  selectedRoutes: readonly PlannerRouteLike[],
  tankRangeKm = 550,
): DayPlanFuelRangeSummary {
  const safeRangeKm = Number.isFinite(tankRangeKm) && tankRangeKm > 0 ? tankRangeKm : 550;
  const totalDistanceKm = Number(
    selectedRoutes.reduce((acc, route) => acc + Math.max(0, route.distanceKm), 0).toFixed(1),
  );

  if (selectedRoutes.length === 0 || totalDistanceKm === 0) {
    return {
      totalDistanceKm: 0,
      tankRangeKm: safeRangeKm,
      tankUsagePercent: 0,
      refuelStopsRecommended: 0,
      rangeStatus: "empty",
    };
  }

  const tankUsagePercent = Math.round((totalDistanceKm / safeRangeKm) * 100);
  const refuelStopsRecommended =
    tankUsagePercent >= 80 ? Math.max(1, Math.floor(totalDistanceKm / safeRangeKm)) : 0;

  return {
    totalDistanceKm,
    tankRangeKm: safeRangeKm,
    tankUsagePercent,
    refuelStopsRecommended,
    rangeStatus: tankUsagePercent >= 80 ? "refuel-advised" : "comfortable",
  };
}

/**
 * Summarize sightseeing stop density per route and per 100 km across the shortlisted day plan.
 */
export function summarizeDayPlanStopDensity(
  selectedRoutes: readonly PlannerRouteLike[],
): DayPlanStopDensitySummary {
  const routeCount = selectedRoutes.length;
  if (routeCount === 0) {
    return {
      routeCount: 0,
      totalStops: 0,
      averageStopsPerRoute: 0,
      stopsPer100Km: 0,
      pacingDensity: "empty",
    };
  }

  const totalStops = selectedRoutes.reduce((acc, route) => acc + route.stops.length, 0);
  const totalDistanceKm = selectedRoutes.reduce((acc, route) => acc + Math.max(0, route.distanceKm), 0);
  const averageStopsPerRoute = Number((totalStops / routeCount).toFixed(1));
  const stopsPer100Km =
    totalDistanceKm > 0 ? Number(((totalStops / totalDistanceKm) * 100).toFixed(1)) : 0;

  let pacingDensity: DayPlanStopDensitySummary["pacingDensity"] = "balanced";
  if (averageStopsPerRoute < 3) {
    pacingDensity = "light";
  } else if (averageStopsPerRoute >= 6 || stopsPer100Km >= 10) {
    pacingDensity = "dense";
  }

  return {
    routeCount,
    totalStops,
    averageStopsPerRoute,
    stopsPer100Km,
    pacingDensity,
  };
}
