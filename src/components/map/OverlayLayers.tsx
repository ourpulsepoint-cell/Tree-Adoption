import { useEffect, useRef, useCallback } from "react";
import { useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { OverlayLayer } from "@/utils/mapLayers";

interface Props {
  layers: OverlayLayer[];
  visibility?: Record<string, boolean>;
}

const LAYER_COLORS = ["#e74c3c", "#2980b9", "#27ae60", "#8e44ad", "#f39c12", "#1abc9c", "#e84393", "#d35400"];

export default function OverlayLayers({ layers, visibility }: Props) {
  const map = useMap();
  const geoJsonGroupsRef = useRef<L.GeoJSON[]>([]);

  const updateLabels = useCallback(() => {
    const zoom = map.getZoom();
    geoJsonGroupsRef.current.forEach((g) => {
      g.eachLayer((l) => {
        const t = (l as any).getTooltip?.()?.getElement?.();
        if (t) t.style.display = zoom >= 12 ? "" : "none";
      });
    });
  }, [map]);

  useMapEvents({ zoomend: updateLabels });

  useEffect(() => {
    const added: L.Layer[] = [];
    let ci = 0;

    layers.forEach((ol) => {
      if (visibility?.[ol.id] === false || !ol.visible) return;

      if (ol.type === "geojson") {
        const color = LAYER_COLORS[ci++ % LAYER_COLORS.length];
        fetch(ol.url).then(r => r.json()).then(data => {
          const gl = L.geoJSON(data, {
            style: (f) => ({ color: f?.properties?.stroke || color, weight: 2, fillColor: f?.properties?.fill || color, fillOpacity: 0.25 }),
            onEachFeature: (f, l) => {
              if (!f.properties) return;
              const title = f.properties.name || f.properties.Name || "";
              const entries = Object.entries(f.properties).filter(([k, v]) => v && !k.startsWith("stroke") && !k.startsWith("fill"));
              if (entries.length) {
                let html = '<div style="font-size:12px;">';
                if (title) html += `<b>${title}</b><br/>`;
                entries.forEach(([k, v]) => { html += `<b>${k}:</b> ${v}<br/>`; });
                html += '</div>';
                l.bindPopup(html, { maxWidth: 300 });
              }
              if (title) l.bindTooltip(String(title), { permanent: true, direction: "center", className: "geojson-label" });
            },
          }).addTo(map);

          added.push(gl);
          geoJsonGroupsRef.current.push(gl);
          updateLabels();
        }).catch(console.error);
      } else if (ol.type === "wmts") {
        let url = ol.url.replace(/\/wmts\/?$/i, "");
        if (!url.includes("{z}")) url += "/{z}/{x}/{y}";
        const tl = L.tileLayer(url, { maxZoom: 22, attribution: ol.name }).addTo(map);
        added.push(tl);
      }
    });

    return () => {
      added.forEach(l => map.removeLayer(l));
      geoJsonGroupsRef.current = [];
    };
  }, [map, layers, visibility, updateLabels]);

  return null;
}
