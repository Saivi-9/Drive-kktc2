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

  return {
    favorites,
    favoriteCount: favorites.length,
    hasFavorites: favorites.length > 0,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    clearFavorites,
    isFavorite,
    areAllFavorite,
  };
}
