import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPlannerShareUrl,
  calculateActiveTimeBreakdown,
  checkDayPlanTimeBudget,
  classifyDayPlanPace,
  countFreeAndPaidStops,
  estimateDayPlanCostSummary,
  estimateDayPlanFuelRange,
  estimateEntryFeeRange,
  estimateRecommendedTripDays,
  estimateRouteFuel,
  filterRoutesByQuery,
  formatDayPlanShareText,
  getNextRecommendedRoute,
  parsePlannerShareQuery,
  reorderSelectedRouteIds,
  sanitizeSelectedRouteIds,
  sortRoutesForPlanner,
  splitDayPlanIntoDays,
  summarizeDayPlan,
  summarizeDayPlanDifficultyMix,
  summarizeDayPlanStopDensity,
  summarizeRouteCategories,
  toggleRouteSelection,
} from "../src/lib/route-planner.ts";

const sampleRoutes = [
  {
    id: "r1",
    slug: "forgotten-kingdoms",
    title: "Forgotten Kingdoms",
    tagline: "Ancient ruins and ridge views",
    category: ["History", "Photography"],
    difficulty: "Moderate",
    distanceKm: 128,
    drivingTimeHours: 2.5,
    walkingTimeHours: 3,
    stops: [{ entryFee: "~15 TRY" }, { entryFee: "Free" }],
  },
  {
    id: "r2",
    slug: "family-beach-day",
    title: "Family Beach Day",
    tagline: "Easy shallow coves for kids",
    category: ["Coastline", "Family Friendly"],
    difficulty: "Easy",
    distanceKm: 64.5,
    drivingTimeHours: 1.5,
    walkingTimeHours: 2,
    stops: [{ entryFee: "Free entry" }],
  },
  {
    id: "r3",
    slug: "mountain-pass",
    title: "Five Finger Mountain Pass",
    tagline: "Steep switchbacks and castles",
    category: ["History", "Nature"],
    difficulty: "Challenging",
    distanceKm: 145,
    drivingTimeHours: 3.7,
    walkingTimeHours: 2.5,
    stops: [{ entryFee: "40 TRY" }, { entryFee: "30 TRY" }, { entryFee: "20 TRY" }],
  },
];

test("toggleRouteSelection adds, removes, and ignores blank route IDs", () => {
  assert.deepEqual(toggleRouteSelection([], " r1 "), ["r1"]);
  assert.deepEqual(toggleRouteSelection(["r1", "r2"], "r1"), ["r2"]);
  assert.deepEqual(toggleRouteSelection(["r1"], "   "), ["r1"]);
});

test("sanitizeSelectedRouteIds removes unknown, non-string, blank, and duplicate entries", () => {
  const cleaned = sanitizeSelectedRouteIds(
    [" r1 ", 42, "", "unknown", "r2", "r1", null],
    ["r1", "r2", "r3"],
  );
  assert.deepEqual(cleaned, ["r1", "r2"]);
  assert.deepEqual(sanitizeSelectedRouteIds("not-an-array", ["r1"]), []);
});

test("summarizeDayPlan aggregates empty, single, and multi-route plans accurately", () => {
  const empty = summarizeDayPlan([]);
  assert.equal(empty.routeCount, 0);
  assert.equal(empty.maxDifficulty, null);
  assert.equal(empty.isFullDayRecommended, false);

  const single = summarizeDayPlan([sampleRoutes[0]]);
  assert.equal(single.routeCount, 1);
  assert.equal(single.totalStops, 2);
  assert.equal(single.totalDistanceKm, 128);
  assert.equal(single.totalDrivingHours, 2.5);
  assert.equal(single.totalWalkingHours, 3);
  assert.equal(single.totalActiveHours, 5.5);
  assert.equal(single.maxDifficulty, "Moderate");
  assert.equal(single.isFullDayRecommended, true);

  const combined = summarizeDayPlan([sampleRoutes[0], sampleRoutes[2]]);
  assert.equal(combined.routeCount, 2);
  assert.equal(combined.totalStops, 5);
  assert.equal(combined.totalDistanceKm, 273);
  assert.equal(combined.totalDrivingHours, 6.2);
  assert.equal(combined.totalWalkingHours, 5.5);
  assert.equal(combined.totalActiveHours, 11.7);
  assert.equal(combined.maxDifficulty, "Challenging");
  assert.equal(combined.isFullDayRecommended, false);
});

test("filterRoutesByQuery filters by search, category, difficulty, quickFilter, and favorites", () => {
  assert.equal(filterRoutesByQuery(sampleRoutes, {}).length, 3);
  assert.deepEqual(
    filterRoutesByQuery(sampleRoutes, { searchQuery: "  coves " }).map((r) => r.id),
    ["r2"],
  );
  assert.deepEqual(
    filterRoutesByQuery(sampleRoutes, { category: "History", difficulty: "Challenging" }).map((r) => r.id),
    ["r3"],
  );
  assert.deepEqual(
    filterRoutesByQuery(sampleRoutes, { quickFilter: "short" }).map((r) => r.id),
    ["r1", "r2"],
  );
  assert.deepEqual(
    filterRoutesByQuery(sampleRoutes, { quickFilter: "free" }).map((r) => r.id),
    ["r1", "r2"],
  );
  assert.deepEqual(
    filterRoutesByQuery(sampleRoutes, { savedOnly: true, isFavorite: (id) => id === "r3" }).map((r) => r.id),
    ["r3"],
  );
});

test("sortRoutesForPlanner orders routes without mutating input catalog", () => {
  const originalOrder = sampleRoutes.map((r) => r.id);
  assert.deepEqual(
    sortRoutesForPlanner(sampleRoutes, "recommended").map((r) => r.id),
    originalOrder,
  );
  assert.deepEqual(
    sortRoutesForPlanner(sampleRoutes, "shortest-drive").map((r) => r.id),
    ["r2", "r1", "r3"],
  );
  assert.deepEqual(
    sortRoutesForPlanner(sampleRoutes, "shortest-distance").map((r) => r.id),
    ["r2", "r1", "r3"],
  );
  assert.deepEqual(
    sortRoutesForPlanner(sampleRoutes, "easiest").map((r) => r.id),
    ["r2", "r1", "r3"],
  );
  assert.deepEqual(
    sortRoutesForPlanner(sampleRoutes, "most-stops").map((r) => r.id),
    ["r3", "r1", "r2"],
  );
  assert.deepEqual(
    sampleRoutes.map((r) => r.id),
    originalOrder,
  );
});

test("estimateRouteFuel calculates fuel liters and cost with safe clamping", () => {
  assert.deepEqual(estimateRouteFuel(100), {
    estimatedLiters: 7.5,
    estimatedCost: 10.88,
  });
  assert.deepEqual(
    estimateRouteFuel(200, { consumptionLitersPer100Km: 6, fuelPricePerLiter: 1.5 }),
    { estimatedLiters: 12, estimatedCost: 18 },
  );
  assert.deepEqual(estimateRouteFuel(-50), {
    estimatedLiters: 0,
    estimatedCost: 0,
  });
  assert.deepEqual(estimateRouteFuel(Number.NaN), {
    estimatedLiters: 0,
    estimatedCost: 0,
  });
});

test("getNextRecommendedRoute selects best unselected fit within active-hour budget", () => {
  assert.equal(getNextRecommendedRoute(sampleRoutes, [])?.id, "r3");
  assert.equal(getNextRecommendedRoute(sampleRoutes, ["r2"], 9)?.id, "r1");
  assert.equal(getNextRecommendedRoute(sampleRoutes, ["r1"], 8), null);
  assert.equal(getNextRecommendedRoute(sampleRoutes, ["r1", "r2", "r3"]), null);
});

test("countFreeAndPaidStops summarizes free vs paid stop counts and ratio", () => {
  assert.deepEqual(countFreeAndPaidStops([]), {
    totalStops: 0,
    freeStops: 0,
    paidStops: 0,
    freeRatio: 0,
  });
  assert.deepEqual(countFreeAndPaidStops([sampleRoutes[0], sampleRoutes[1]]), {
    totalStops: 3,
    freeStops: 2,
    paidStops: 1,
    freeRatio: 0.67,
  });
  assert.deepEqual(countFreeAndPaidStops([sampleRoutes[2]]), {
    totalStops: 3,
    freeStops: 0,
    paidStops: 3,
    freeRatio: 0,
  });
});

test("classifyDayPlanPace and estimateRecommendedTripDays evaluate trip pacing safely", () => {
  assert.equal(classifyDayPlanPace(-1), "relaxed");
  assert.equal(classifyDayPlanPace(Number.NaN), "relaxed");
  assert.equal(classifyDayPlanPace(4), "relaxed");
  assert.equal(classifyDayPlanPace(6.5), "balanced");
  assert.equal(classifyDayPlanPace(8.5), "packed");
  assert.equal(classifyDayPlanPace(11.2), "multi-day");

  assert.equal(estimateRecommendedTripDays(0), 0);
  assert.equal(estimateRecommendedTripDays(-4), 0);
  assert.equal(estimateRecommendedTripDays(5.5), 1);
  assert.equal(estimateRecommendedTripDays(11.7), 2);
  assert.equal(estimateRecommendedTripDays(12, 4), 3);
  assert.equal(estimateRecommendedTripDays(10, 0), 2);
});

test("splitDayPlanIntoDays partitions routes into balanced day buckets", () => {
  assert.deepEqual(splitDayPlanIntoDays([]), []);

  const singleDay = splitDayPlanIntoDays([sampleRoutes[1]], 7);
  assert.equal(singleDay.length, 1);
  assert.equal(singleDay[0].dayNumber, 1);
  assert.equal(singleDay[0].totalActiveHours, 3.5);
  assert.equal(singleDay[0].totalStops, 1);

  const multiDay = splitDayPlanIntoDays(sampleRoutes, 7);
  assert.equal(multiDay.length, 3);
  assert.deepEqual(
    multiDay.map((bucket) => bucket.routes.map((route) => route.id)),
    [["r1"], ["r2"], ["r3"]],
  );

  const generousBudget = splitDayPlanIntoDays([sampleRoutes[0], sampleRoutes[1], sampleRoutes[2]], 9);
  assert.equal(generousBudget.length, 2);
  assert.deepEqual(
    generousBudget[0].routes.map((route) => route.id),
    ["r1", "r2"],
  );
  assert.equal(generousBudget[0].totalActiveHours, 9);
  assert.equal(generousBudget[0].totalDistanceKm, 192.5);
  assert.deepEqual(
    generousBudget[1].routes.map((route) => route.id),
    ["r3"],
  );
});

test("formatDayPlanShareText formats empty, single-day, and multi-day itineraries", () => {
  assert.match(formatDayPlanShareText([]), /No routes selected\./);

  const singleDayText = formatDayPlanShareText([sampleRoutes[1]]);
  assert.match(singleDayText, /Drive KKTC Day Plan \(1 route\)/);
  assert.match(singleDayText, /Distance: 64\.5 km \| Active time: 3\.5 hrs \| Pace: relaxed/);
  assert.match(singleDayText, /Selected routes:/);
  assert.match(singleDayText, /1\. Family Beach Day \(64\.5 km, Easy\)/);

  const multiDayText = formatDayPlanShareText([sampleRoutes[0], sampleRoutes[2]], { maxHoursPerDay: 7 });
  assert.match(multiDayText, /Drive KKTC Day Plan \(2 routes\)/);
  assert.match(multiDayText, /Suggested 2-day split:/);
  assert.match(multiDayText, /Day 1: Forgotten Kingdoms/);
  assert.match(multiDayText, /Day 2: Five Finger Mountain Pass/);
});

test("reorderSelectedRouteIds moves items up/down safely without mutating input", () => {
  const initial = ["r1", "r2", "r3"];
  assert.deepEqual(reorderSelectedRouteIds(initial, "r2", "up"), ["r2", "r1", "r3"]);
  assert.deepEqual(reorderSelectedRouteIds(initial, "r2", "down"), ["r1", "r3", "r2"]);
  assert.deepEqual(reorderSelectedRouteIds(initial, "r1", "up"), ["r1", "r2", "r3"]);
  assert.deepEqual(reorderSelectedRouteIds(initial, "r3", "down"), ["r1", "r2", "r3"]);
  assert.deepEqual(reorderSelectedRouteIds(initial, "missing", "up"), ["r1", "r2", "r3"]);
  assert.deepEqual(initial, ["r1", "r2", "r3"]);
});

test("estimateEntryFeeRange aggregates free, fixed, range, and unpriced stop fees", () => {
  assert.deepEqual(estimateEntryFeeRange([]), {
    minTry: 0,
    maxTry: 0,
    parsedPaidStops: 0,
    unpricedPaidStops: 0,
  });

  assert.deepEqual(estimateEntryFeeRange([sampleRoutes[0], sampleRoutes[2]]), {
    minTry: 105,
    maxTry: 105,
    parsedPaidStops: 4,
    unpricedPaidStops: 0,
  });

  const mixedRoute = {
    ...sampleRoutes[0],
    stops: [
      { entryFee: "Free" },
      { entryFee: "20-35 TRY" },
      { entryFee: "Optional donation" },
    ],
  };
  assert.deepEqual(estimateEntryFeeRange([mixedRoute]), {
    minTry: 20,
    maxTry: 35,
    parsedPaidStops: 1,
    unpricedPaidStops: 1,
  });
});

test("summarizeRouteCategories ranks category coverage and calculateActiveTimeBreakdown splits drive/walk", () => {
  assert.deepEqual(summarizeRouteCategories([]), []);
  assert.deepEqual(summarizeRouteCategories(sampleRoutes), [
    { category: "History", count: 2 },
    { category: "Coastline", count: 1 },
    { category: "Family Friendly", count: 1 },
    { category: "Nature", count: 1 },
    { category: "Photography", count: 1 },
  ]);

  assert.deepEqual(calculateActiveTimeBreakdown([]), {
    drivingHours: 0,
    walkingHours: 0,
    drivingSharePercent: 0,
    walkingSharePercent: 0,
  });

  assert.deepEqual(calculateActiveTimeBreakdown([sampleRoutes[0], sampleRoutes[1]]), {
    drivingHours: 4,
    walkingHours: 5,
    drivingSharePercent: 44,
    walkingSharePercent: 56,
  });
});

test("buildPlannerShareUrl and parsePlannerShareQuery round-trip valid route selections safely", () => {
  assert.equal(buildPlannerShareUrl([]), "/planner");
  assert.equal(buildPlannerShareUrl([], "https://drivekktc.com/"), "https://drivekktc.com/planner");

  const sharePath = buildPlannerShareUrl([" r1 ", "r2", "r1", " "]);
  assert.equal(sharePath, "/planner?routes=r1%2Cr2");

  const fullUrl = buildPlannerShareUrl(["r1", "r3"], "https://drivekktc.com/");
  assert.equal(fullUrl, "https://drivekktc.com/planner?routes=r1%2Cr3");

  assert.deepEqual(
    parsePlannerShareQuery("?routes=r1,unknown,r3,r1", ["r1", "r2", "r3"]),
    ["r1", "r3"],
  );
  assert.deepEqual(parsePlannerShareQuery("", ["r1", "r2"]), []);
  assert.deepEqual(parsePlannerShareQuery("?foo=bar", ["r1", "r2"]), []);
});

test("checkDayPlanTimeBudget classifies empty, under_budget, near_limit, and over_budget", () => {
  assert.deepEqual(checkDayPlanTimeBudget([]), {
    totalActiveHours: 0,
    maxHoursPerDay: 8,
    remainingHours: 8,
    overageHours: 0,
    utilizationPercent: 0,
    status: "empty",
  });

  assert.deepEqual(checkDayPlanTimeBudget([sampleRoutes[1]]), {
    totalActiveHours: 3.5,
    maxHoursPerDay: 8,
    remainingHours: 4.5,
    overageHours: 0,
    utilizationPercent: 44,
    status: "under_budget",
  });

  assert.deepEqual(checkDayPlanTimeBudget([sampleRoutes[2]], 7), {
    totalActiveHours: 6.2,
    maxHoursPerDay: 7,
    remainingHours: 0.8,
    overageHours: 0,
    utilizationPercent: 89,
    status: "near_limit",
  });

  assert.deepEqual(checkDayPlanTimeBudget([sampleRoutes[0], sampleRoutes[1]], 8), {
    totalActiveHours: 9,
    maxHoursPerDay: 8,
    remainingHours: 0,
    overageHours: 1,
    utilizationPercent: 113,
    status: "over_budget",
  });
});

test("estimateDayPlanCostSummary combines fuel cost, entry fee range, and stop counts", () => {
  assert.deepEqual(estimateDayPlanCostSummary([]), {
    totalDistanceKm: 0,
    estimatedFuelLiters: 0,
    estimatedFuelCost: 0,
    minEntryFeeTry: 0,
    maxEntryFeeTry: 0,
    freeStops: 0,
    paidStops: 0,
  });

  const combined = estimateDayPlanCostSummary([sampleRoutes[0], sampleRoutes[2]], {
    consumptionLitersPer100Km: 8,
    fuelPricePerLiter: 1.5,
  });
  assert.equal(combined.totalDistanceKm, 273);
  assert.equal(combined.estimatedFuelLiters, 21.8);
  assert.equal(combined.estimatedFuelCost, 32.76);
  assert.equal(combined.minEntryFeeTry, 105);
  assert.equal(combined.maxEntryFeeTry, 105);
  assert.equal(combined.freeStops, 1);
  assert.equal(combined.paidStops, 4);
});

test("summarizeDayPlanDifficultyMix counts route difficulty tiers and beginner friendliness", () => {
  assert.deepEqual(summarizeDayPlanDifficultyMix([]), {
    easyCount: 0,
    moderateCount: 0,
    challengingCount: 0,
    peakDifficulty: null,
    isBeginnerFriendly: false,
  });

  assert.deepEqual(summarizeDayPlanDifficultyMix([sampleRoutes[0], sampleRoutes[1]]), {
    easyCount: 1,
    moderateCount: 1,
    challengingCount: 0,
    peakDifficulty: "Moderate",
    isBeginnerFriendly: true,
  });

  assert.deepEqual(summarizeDayPlanDifficultyMix(sampleRoutes), {
    easyCount: 1,
    moderateCount: 1,
    challengingCount: 1,
    peakDifficulty: "Challenging",
    isBeginnerFriendly: false,
  });
});

test("estimateDayPlanFuelRange calculates tank usage percentage and refuel advisory", () => {
  assert.deepEqual(estimateDayPlanFuelRange([]), {
    totalDistanceKm: 0,
    tankRangeKm: 550,
    tankUsagePercent: 0,
    refuelStopsRecommended: 0,
    rangeStatus: "empty",
  });

  const comfortable = estimateDayPlanFuelRange([sampleRoutes[0]], 550);
  assert.equal(comfortable.rangeStatus, "comfortable");
  assert.equal(comfortable.refuelStopsRecommended, 0);

  const advised = estimateDayPlanFuelRange(sampleRoutes, 300);
  assert.equal(advised.rangeStatus, "refuel-advised");
  assert.ok(advised.tankUsagePercent >= 80);
  assert.ok(advised.refuelStopsRecommended >= 1);
});

test("summarizeDayPlanStopDensity computes average stops per route and stops per 100 km", () => {
  assert.deepEqual(summarizeDayPlanStopDensity([]), {
    routeCount: 0,
    totalStops: 0,
    averageStopsPerRoute: 0,
    stopsPer100Km: 0,
    pacingDensity: "empty",
  });

  const light = summarizeDayPlanStopDensity([sampleRoutes[1]]);
  assert.equal(light.totalStops, 1);
  assert.equal(light.averageStopsPerRoute, 1);
  assert.equal(light.pacingDensity, "light");

  const combined = summarizeDayPlanStopDensity([sampleRoutes[0], sampleRoutes[2]]);
  assert.equal(combined.routeCount, 2);
  assert.equal(combined.totalStops, 5);
  assert.equal(combined.averageStopsPerRoute, 2.5);
  assert.ok(combined.stopsPer100Km > 0);
});
