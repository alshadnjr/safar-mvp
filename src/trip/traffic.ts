/** Traffic tiles need the browser key. Kept apart so the map library can load late. */
export const HAS_TRAFFIC_TILES = Boolean(import.meta.env.VITE_TOMTOM_MAP_KEY);
