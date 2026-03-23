import L from "leaflet";

type PinSize = "sm" | "md" | "lg";
const PIN_SIZES: Record<PinSize, { w: number; h: number }> = {
  sm: { w: 28, h: 36 }, md: { w: 36, h: 46 }, lg: { w: 44, h: 56 },
};

let idSeq = 0;

function createTreeIcon(baseColor: string, highlightColor: string, size: PinSize = "md"): L.Icon {
  const { w, h } = PIN_SIZES[size];
  const uid = `t${++idSeq}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 52" width="${w}" height="${h}">
  <defs>
    <linearGradient id="tr${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#a0724a"/>
      <stop offset="100%" stop-color="#6b4226"/>
    </linearGradient>
    <linearGradient id="cn${uid}" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="${highlightColor}"/>
      <stop offset="55%" stop-color="${baseColor}"/>
    </linearGradient>
  </defs>
  <ellipse cx="20" cy="49" rx="8" ry="2.5" fill="black" opacity="0.15"/>
  <rect x="17" y="34" width="6" height="12" rx="2" fill="url(#tr${uid})"/>
  <ellipse cx="20" cy="28" rx="15" ry="9.5" fill="url(#cn${uid})" opacity="0.65"/>
  <ellipse cx="20" cy="22" rx="13" ry="9.5" fill="url(#cn${uid})" opacity="0.78"/>
  <ellipse cx="20" cy="15.5" rx="11" ry="8.5" fill="url(#cn${uid})" opacity="0.88"/>
  <ellipse cx="20" cy="10" rx="8" ry="7" fill="url(#cn${uid})"/>
  <ellipse cx="15.5" cy="9" rx="3.8" ry="3.2" fill="white" opacity="0.22"/>
  <ellipse cx="13.5" cy="17" rx="2.8" ry="2.2" fill="white" opacity="0.12"/>
</svg>`;
  return new L.Icon({
    iconUrl: "data:image/svg+xml," + encodeURIComponent(svg),
    iconSize: [w, h],
    iconAnchor: [w / 2, h],
    popupAnchor: [0, -h],
  });
}

const greenIcons = {
  sm: createTreeIcon("#16a34a", "#4ade80", "sm"),
  md: createTreeIcon("#16a34a", "#4ade80", "md"),
  lg: createTreeIcon("#16a34a", "#4ade80", "lg"),
};
const redIcons = {
  sm: createTreeIcon("#dc2626", "#f87171", "sm"),
  md: createTreeIcon("#dc2626", "#f87171", "md"),
  lg: createTreeIcon("#dc2626", "#f87171", "lg"),
};

export const modernIcon = greenIcons.md;
export const modernIconSm = greenIcons.sm;
export const modernIconLg = greenIcons.lg;

function sizeForZoom(zoom: number): PinSize {
  if (zoom <= 8) return "sm";
  if (zoom <= 13) return "md";
  return "lg";
}

export function iconForZoom(zoom: number) {
  return greenIcons[sizeForZoom(zoom)];
}

export function treeIconForStatus(zoom: number, hasFollowup: boolean): L.Icon {
  const size = sizeForZoom(zoom);
  return hasFollowup ? greenIcons[size] : redIcons[size];
}
