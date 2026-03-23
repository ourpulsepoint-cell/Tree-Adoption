export const TILE_LAYERS = {
  "Google Road": {
    url: "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
    attribution: "&copy; Google",
    maxZoom: 21,
  },
  "Google Hybrid": {
    url: "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
    attribution: "&copy; Google",
    maxZoom: 21,
  },
  ESRI: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri",
    maxZoom: 23,
  },
  Leaflet: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
} as const;

export type LayerName = keyof typeof TILE_LAYERS;

export interface OverlayLayer {
  id: string;
  name: string;
  url: string;
  type: "geojson" | "wmts";
  visible: boolean;
}

const STORAGE_KEY = "tree_plantation_overlay_layers";

export function getOverlayLayers(): OverlayLayer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveOverlayLayers(layers: OverlayLayer[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(layers));
}
