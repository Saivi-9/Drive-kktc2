import { useState, useEffect } from "react";

export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);

  const persistFavorites = (next: string[]) => {
    try {
      localStorage.setItem("drivekktc-favorites", JSON.stringify(next));
    } catch (e) {
      console.error("Failed to save favorites to localStorage", e);
    }
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem("drivekktc-favorites");
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.every((item): item is string => typeof item === "string")) {
          setFavorites(Array.from(new Set(parsed.map((id) => id.trim()).filter(Boolean))));
        }
      }
    } catch (e) {
      console.error("Failed to read favorites from localStorage", e);
    }
  }, []);

  const toggleFavorite = (routeId: string) => {
    const normalizedId = routeId.trim();
    if (!normalizedId) return;
    setFavorites((prev) => {
      const newFavs = prev.includes(normalizedId)
        ? prev.filter((id) => id !== normalizedId)
        : [...prev, normalizedId];
      persistFavorites(newFavs);
      return newFavs;
    });
  };

  const clearFavorites = () => {
    setFavorites([]);
    try {
      localStorage.removeItem("drivekktc-favorites");
    } catch (e) {
      console.error("Failed to clear favorites from localStorage", e);
    }
  };

  const isFavorite = (routeId: string) => favorites.includes(routeId.trim());

  const areAllFavorite = (routeIds: string[]) => {
    const normalizedIds = routeIds.map((id) => id.trim()).filter(Boolean);
    return normalizedIds.length > 0 && normalizedIds.every((id) => favorites.includes(id));
  };

  const addFavorite = (routeId: string) => {
    const normalizedId = routeId.trim();
    if (!normalizedId) return;
    setFavorites((prev) => {
      if (prev.includes(normalizedId)) return prev;
      const next = [...prev, normalizedId];
      persistFavorites(next);
      return next;
    });
  };

  const removeFavorite = (routeId: string) => {
    const normalizedId = routeId.trim();
    if (!normalizedId) return;
    setFavorites((prev) => {
      if (!prev.includes(normalizedId)) return prev;
      const next = prev.filter((id) => id !== normalizedId);
      persistFavorites(next);
      return next;
    });
  };

  const setFavoriteBatch = (routeIds: string[], shouldBeFavorite: boolean) => {
    const normalizedIds = Array.from(new Set(routeIds.map((id) => id.trim()).filter(Boolean)));
    if (normalizedIds.length === 0) return;
    setFavorites((prev) => {
      const next = shouldBeFavorite
        ? Array.from(new Set([...prev, ...normalizedIds]))
        : prev.filter((id) => !normalizedIds.includes(id));
      persistFavorites(next);
      return next;
    });
  };

  const getFavoriteCountInList = (routeIds: string[]): number => {
    const normalizedIds = new Set(routeIds.map((id) => id.trim()).filter(Boolean));
    let count = 0;
    for (const id of normalizedIds) {
      if (favorites.includes(id)) count += 1;
    }
    return count;
  };

  const getFavoritesSnapshot = (): string[] => [...favorites].sort();

  const replaceFavorites = (routeIds: string[]) => {
    const next = Array.from(new Set(routeIds.map((id) => id.trim()).filter(Boolean)));
    setFavorites(next);
    persistFavorites(next);
  };

  const toggleAllFavorites = (routeIds: string[]) => {
    const normalizedIds = Array.from(new Set(routeIds.map((id) => id.trim()).filter(Boolean)));
    if (normalizedIds.length === 0) return;
    setFavorites((prev) => {
      const allPresent = normalizedIds.every((id) => prev.includes(id));
      const next = allPresent
        ? prev.filter((id) => !normalizedIds.includes(id))
        : Array.from(new Set([...prev, ...normalizedIds]));
      persistFavorites(next);
      return next;
    });
  };

  const filterFavoriteIds = (routeIds: string[]): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const rawId of routeIds) {
      const id = rawId.trim();
      if (id && !seen.has(id) && favorites.includes(id)) {
        seen.add(id);
        result.push(id);
      }
    }
    return result;
  };

  return {
    favorites,
    favoriteCount: favorites.length,
    hasFavorites: favorites.length > 0,
    addFavorite,
    removeFavorite,
    setFavoriteBatch,
    replaceFavorites,
    toggleAllFavorites,
    filterFavoriteIds,
    getFavoriteCountInList,
    getFavoritesSnapshot,
    toggleFavorite,
    clearFavorites,
    isFavorite,
    areAllFavorite,
  };
}
