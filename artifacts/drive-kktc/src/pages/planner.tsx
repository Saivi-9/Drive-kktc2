import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowDown, ArrowUp, CalendarDays, Car, Check, Printer, RotateCcw, Trash2 } from "lucide-react";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { routes } from "@/data/routes";
import {
  classifyDayPlanPace,
  countFreeAndPaidStops,
  estimateEntryFeeRange,
  estimateRouteFuel,
  reorderSelectedRouteIds,
  sanitizeSelectedRouteIds,
  splitDayPlanIntoDays,
  summarizeDayPlan,
  toggleRouteSelection,
} from "@/lib/route-planner";

const PLANNER_STORAGE_KEY = "drivekktc-day-plan";

export default function Planner() {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PLANNER_STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      const validIds = routes.map((route) => route.id);
      setSelected(sanitizeSelectedRouteIds(parsed, validIds));
    } catch {
      /* optional persistence */
    }
  }, []);

  const persistSelection = (next: string[]) => {
    try {
      if (next.length === 0) {
        localStorage.removeItem(PLANNER_STORAGE_KEY);
      } else {
        localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      /* optional persistence */
    }
  };

  const plan = useMemo(() => {
    const byId = new Map(routes.map((route) => [route.id, route]));
    return selected
      .map((id) => byId.get(id))
      .filter((route): route is (typeof routes)[number] => route !== undefined);
  }, [selected]);
  const summary = useMemo(() => summarizeDayPlan(plan), [plan]);
  const fuelEstimate = useMemo(() => estimateRouteFuel(summary.totalDistanceKm), [summary.totalDistanceKm]);
  const stopFees = useMemo(() => countFreeAndPaidStops(plan), [plan]);
  const entryFeeRange = useMemo(() => estimateEntryFeeRange(plan), [plan]);
  const dayBuckets = useMemo(() => splitDayPlanIntoDays(plan), [plan]);
  const paceLabel = useMemo(() => {
    const pace = classifyDayPlanPace(summary.totalActiveHours);
    return pace === "multi-day" ? "Multi-day" : pace.charAt(0).toUpperCase() + pace.slice(1);
  }, [summary.totalActiveHours]);

  const toggle = (id: string) => {
    setSelected((items) => {
      const next = toggleRouteSelection(items, id);
      persistSelection(next);
      return next;
    });
  };

  const move = (id: string, direction: "up" | "down") => {
    setSelected((items) => {
      const next = reorderSelectedRouteIds(items, id, direction);
      persistSelection(next);
      return next;
    });
  };

  const clearSelection = () => {
    setSelected([]);
    persistSelection([]);
  };

  return (
    <Layout>
      <section className="pt-32 pb-24">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="max-w-3xl mb-12">
            <p className="text-primary font-medium mb-3">DAY PLANNER</p>
            <h1 className="font-serif text-4xl md:text-6xl font-bold mb-5">Make the day your own</h1>
            <p className="text-lg text-muted-foreground">
              Save a simple shortlist of routes, compare the practical details, and print it before you leave.
            </p>
          </div>
          <div className="grid lg:grid-cols-[1fr_340px] gap-8 items-start">
            <div className="grid md:grid-cols-2 gap-4">
              {routes.map((route) => {
                const added = selected.includes(route.id);
                return (
                  <button
                    key={route.id}
                    type="button"
                    aria-pressed={added}
                    onClick={() => toggle(route.id)}
                    className={`text-left rounded-2xl border p-5 transition-colors ${
                      added ? "border-primary bg-primary/5" : "hover:border-primary/40"
                    }`}
                  >
                    <div className="flex justify-between gap-3">
                      <div>
                        <h2 className="font-serif text-xl font-bold">{route.title}</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          {route.duration} · {route.distanceKm} km
                        </p>
                      </div>
                      {added && <Check className="text-primary shrink-0" />}
                    </div>
                    <p className="text-sm text-foreground/70 mt-4 line-clamp-2">{route.tagline}</p>
                  </button>
                );
              })}
            </div>
            <aside className="sticky top-28 rounded-2xl bg-muted p-6 border">
              <div className="flex items-center gap-2 text-primary mb-3">
                <CalendarDays className="w-5 h-5" />
                <span className="font-medium">Your shortlist</span>
              </div>
              <h2 className="font-serif text-2xl font-bold">
                {summary.routeCount ? `${summary.routeCount} route${summary.routeCount > 1 ? "s" : ""} selected` : "Nothing selected yet"}
              </h2>
              {summary.routeCount > 0 ? (
                <>
                  <div className="my-6 space-y-3 text-sm">
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Stops</span>
                      <strong>
                        {summary.totalStops} ({stopFees.freeStops} free)
                      </strong>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Trip pace</span>
                      <strong>
                        {paceLabel}
                        {dayBuckets.length > 1 ? ` (${dayBuckets.length} days)` : ""}
                      </strong>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Distance</span>
                      <strong>{summary.totalDistanceKm} km</strong>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Estimated fuel</span>
                      <strong>~{fuelEstimate.estimatedLiters.toFixed(1)} L</strong>
                    </p>
                    {entryFeeRange.maxTry > 0 && (
                      <p className="flex justify-between">
                        <span className="text-muted-foreground">Est. entry fees</span>
                        <strong>
                          {entryFeeRange.minTry === entryFeeRange.maxTry
                            ? `~${entryFeeRange.minTry} TRY`
                            : `~${entryFeeRange.minTry}–${entryFeeRange.maxTry} TRY`}
                        </strong>
                      </p>
                    )}
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Driving time</span>
                      <strong>{summary.totalDrivingHours.toFixed(1)} hrs</strong>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Walking time</span>
                      <strong>{summary.totalWalkingHours.toFixed(1)} hrs</strong>
                    </p>
                    {summary.maxDifficulty && (
                      <p className="flex justify-between">
                        <span className="text-muted-foreground">Peak difficulty</span>
                        <strong>{summary.maxDifficulty}</strong>
                      </p>
                    )}
                  </div>
                  <div className="border-t pt-4 space-y-2">
                    {plan.map((route, index) => (
                      <div key={route.id} className="flex items-center justify-between gap-2 text-sm">
                        <Link href={`/routes/${route.slug}`} className="hover:text-primary truncate">
                          {route.title}
                        </Link>
                        <div className="flex items-center gap-1 shrink-0">
                          {plan.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => move(route.id, "up")}
                                disabled={index === 0}
                                aria-label={`Move ${route.title} up`}
                                className="disabled:opacity-30"
                              >
                                <ArrowUp className="w-4 h-4 text-muted-foreground" />
                              </button>
                              <button
                                type="button"
                                onClick={() => move(route.id, "down")}
                                disabled={index === plan.length - 1}
                                aria-label={`Move ${route.title} down`}
                                className="disabled:opacity-30"
                              >
                                <ArrowDown className="w-4 h-4 text-muted-foreground" />
                              </button>
                            </>
                          )}
                          <button type="button" onClick={() => toggle(route.id)} aria-label={`Remove ${route.title}`}>
                            <Trash2 className="w-4 h-4 text-muted-foreground" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-6">
                    <Button className="flex-1" onClick={() => window.print()}>
                      <Printer className="w-4 h-4 mr-2" />
                      Print shortlist
                    </Button>
                    <Button variant="outline" onClick={clearSelection} aria-label="Clear shortlist">
                      <RotateCcw className="w-4 h-4" />
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground mt-4">Choose routes on the left to compare them here.</p>
              )}
              <div className="mt-6 pt-5 border-t text-xs text-muted-foreground flex gap-2">
                <Car className="w-4 h-4 shrink-0" />
                {summary.routeCount > 1 && !summary.isFullDayRecommended
                  ? "Combined duration exceeds 8 hours; consider splitting across two days."
                  : "Choose one full-day route for a relaxed itinerary; the shortlist is ideal for comparing options."}
              </div>
            </aside>
          </div>
        </div>
      </section>
    </Layout>
  );
}
