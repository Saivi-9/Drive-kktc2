import { useEffect, useState } from "react";

export function useVisitedStops(routeId: string) {
  const key = `drivekktc-visited-${routeId.trim()}`;
  const [visited, setVisited] = useState<number[]>([]);

  const persistVisited = (next: number[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* optional persistence */
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((item): item is number => typeof item === "number" && Number.isInteger(item) && item >= 0)) {
          setVisited(Array.from(new Set(parsed)));
          return;
        }
      }
      setVisited([]);
    } catch {
      // A private browsing session can block local storage; progress is optional.
      setVisited([]);
    }
  }, [key]);

  const toggleVisited = (index: number) => {
    if (!Number.isInteger(index) || index < 0) return;
    setVisited((current) => {
      const next = current.includes(index) ? current.filter((item) => item !== index) : [...current, index];
      persistVisited(next);
      return next;
    });
  };

  const markStopVisited = (index: number) => {
    if (!Number.isInteger(index) || index < 0) return;
    setVisited((current) => {
      if (current.includes(index)) return current;
      const next = [...current, index];
      persistVisited(next);
      return next;
    });
  };

  const unmarkStopVisited = (index: number) => {
    if (!Number.isInteger(index) || index < 0) return;
    setVisited((current) => {
      if (!current.includes(index)) return current;
      const next = current.filter((item) => item !== index);
      persistVisited(next);
      return next;
    });
  };

  const markAllStopsVisited = (totalStops: number) => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return;
    const count = Math.floor(totalStops);
    const next = Array.from({ length: count }, (_, idx) => idx);
    setVisited(next);
    persistVisited(next);
  };

  const markStopsVisitedBatch = (indices: number[]) => {
    const valid = indices.filter((idx) => Number.isInteger(idx) && idx >= 0);
    if (valid.length === 0) return;
    setVisited((current) => {
      const next = Array.from(new Set([...current, ...valid])).sort((a, b) => a - b);
      persistVisited(next);
      return next;
    });
  };

  const resetAfterStopIndex = (maxInclusiveIndex: number) => {
    if (!Number.isInteger(maxInclusiveIndex) || maxInclusiveIndex < 0) return;
    setVisited((current) => {
      const next = current.filter((idx) => idx <= maxInclusiveIndex);
      persistVisited(next);
      return next;
    });
  };

  const getVisitedStopIndices = (): number[] => [...visited].sort((a, b) => a - b);

  const clearVisited = () => {
    setVisited([]);
    try { localStorage.removeItem(key); } catch { /* optional persistence */ }
  };

  const isStopVisited = (index: number) => Number.isInteger(index) && index >= 0 && visited.includes(index);

  const getCompletionPercentage = (totalStops: number): number => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((visited.length / totalStops) * 100)));
  };

  const getVisitedRatio = (totalStops: number): number => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return 0;
    return Math.min(1, Math.max(0, Number((visited.length / totalStops).toFixed(3))));
  };

  const getRemainingStopsCount = (totalStops: number): number => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return 0;
    return Math.max(0, Math.floor(totalStops) - visited.length);
  };

  const isRouteCompleted = (totalStops: number): boolean => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return false;
    return visited.length >= Math.floor(totalStops);
  };

  const getNextUnvisitedStopIndex = (totalStops: number): number | null => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return null;
    const count = Math.floor(totalStops);
    for (let i = 0; i < count; i++) {
      if (!visited.includes(i)) {
        return i;
      }
    }
    return null;
  };

  const getUnvisitedStopIndices = (totalStops: number): number[] => {
    if (!Number.isFinite(totalStops) || totalStops <= 0) return [];
    const count = Math.floor(totalStops);
    const remaining: number[] = [];
    for (let i = 0; i < count; i++) {
      if (!visited.includes(i)) {
        remaining.push(i);
      }
    }
    return remaining;
  };

  const getRouteProgressSummary = (totalStops: number) => {
    const safeTotal = Number.isFinite(totalStops) && totalStops > 0 ? Math.floor(totalStops) : 0;
    return {
      visitedCount: visited.length,
      totalStops: safeTotal,
      remainingCount: getRemainingStopsCount(safeTotal),
      completionPercentage: getCompletionPercentage(safeTotal),
      isCompleted: isRouteCompleted(safeTotal),
      nextStopIndex: getNextUnvisitedStopIndex(safeTotal),
    };
  };

  const getCompletedMilestones = (totalStops: number) => {
    const pct = getCompletionPercentage(totalStops);
    return {
      quarterReached: pct >= 25,
      halfReached: pct >= 50,
      threeQuartersReached: pct >= 75,
      completed: isRouteCompleted(totalStops),
    };
  };

  const getLastVisitedStopIndex = (): number | null => {
    if (visited.length === 0) return null;
    return Math.max(...visited);
  };

  return {
    visited,
    visitedCount: visited.length,
    hasStartedRoute: visited.length > 0,
    isStopVisited,
    getCompletionPercentage,
    getVisitedRatio,
    getRemainingStopsCount,
    getNextUnvisitedStopIndex,
    getLastVisitedStopIndex,
    getUnvisitedStopIndices,
    getVisitedStopIndices,
    getRouteProgressSummary,
    getCompletedMilestones,
    isRouteCompleted,
    markStopVisited,
    unmarkStopVisited,
    markAllStopsVisited,
    markStopsVisitedBatch,
    resetAfterStopIndex,
    toggleVisited,
    clearVisited,
  };
}
