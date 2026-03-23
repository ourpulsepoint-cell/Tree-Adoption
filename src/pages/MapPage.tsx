import { useEffect, useMemo, useState } from "react";
import { fetchTreeRecords, fetchFollowups, fetchLayers } from "@/services/api";
import { TreeSubmission, TreeFollowup } from "@/types/tree";
import { TILE_LAYERS, LayerName, OverlayLayer, getOverlayLayers, saveOverlayLayers } from "@/utils/mapLayers";
import { DEFAULT_CENTER } from "@/config/app";
import { Loader2, Settings, X, Save, Plus, Trash2, Globe } from "lucide-react";
import { toast } from "sonner";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import { treeIconForStatus } from "@/components/map/modernMarker";
import LayerSwitcher from "@/components/map/LayerSwitcher";
import LocateControl from "@/components/map/LocateControl";
import FullscreenControl from "@/components/map/FullscreenControl";
import OverlayLayers from "@/components/map/OverlayLayers";
import TreePopup, { ALL_POPUP_FIELDS, DEFAULT_POPUP_FIELD_KEYS, savePopupFields } from "@/components/map/TreePopup";

function InvalidateSize() {
  const map = useMap();
  useEffect(() => { setTimeout(() => map.invalidateSize(), 300); }, [map]);
  return null;
}

function ZoomTracker({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMap();
  useEffect(() => { onZoom(map.getZoom()); }, [map, onZoom]);
  useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  return null;
}

export default function MapPage() {
  const [records, setRecords] = useState<TreeSubmission[]>([]);
  const [followups, setFollowups] = useState<TreeFollowup[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeLayer, setActiveLayer] = useState<LayerName>("Google Road");
  const [zoom, setZoom] = useState(7);
  const [showSettings, setShowSettings] = useState(false);
  const [popupFields, setPopupFields] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("popup_visible_fields");
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_POPUP_FIELD_KEYS;
  });

  const [overlayLayers, setOverlayLayers] = useState<OverlayLayer[]>(() =>
    getOverlayLayers().filter(l => l && l.id && l.type)
  );
  const [newLayerName, setNewLayerName] = useState("");
  const [newLayerUrl, setNewLayerUrl] = useState("");
  const [newLayerType, setNewLayerType] = useState<"geojson" | "wmts">("geojson");

  useEffect(() => {
    Promise.all([fetchTreeRecords(), fetchFollowups(), fetchLayers()])
      .then(([recs, fups, remoteLayers]) => {
        setRecords(recs);
        setFollowups(fups);

        if (remoteLayers.length > 0) {
          const localLayers = getOverlayLayers().filter(l => l && l.id && l.type);
          const byId = new Map<string, OverlayLayer>();

          remoteLayers.forEach((layer) => {
            byId.set(String(layer.id), {
              id: String(layer.id),
              name: layer.name,
              url: layer.url,
              type: layer.type,
              visible: layer.visible !== false,
            });
          });

          localLayers.forEach((layer) => {
            if (!byId.has(String(layer.id))) byId.set(String(layer.id), layer);
          });

          const merged = Array.from(byId.values());
          setOverlayLayers(merged);
          saveOverlayLayers(merged);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const points = records
    .filter(r => r.latitude && r.longitude)
    .map(r => ({ ...r, lat: parseFloat(r.latitude), lng: parseFloat(r.longitude) }))
    .filter(p => !isNaN(p.lat) && !isNaN(p.lng));

  const center: [number, number] = points.length > 0 ? [points[0].lat, points[0].lng] : DEFAULT_CENTER;
  const tile = TILE_LAYERS[activeLayer];

  const toggleField = (key: string) => {
    setPopupFields(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const handleSaveSettings = () => {
    savePopupFields(popupFields);
    setShowSettings(false);
  };

  const persistOverlayLayers = (layers: OverlayLayer[]) => {
    setOverlayLayers(layers);
    saveOverlayLayers(layers);
  };

  const handleAddOverlayLayer = () => {
    const name = newLayerName.trim();
    const url = newLayerUrl.trim();

    if (!name) { toast.error("Enter layer name"); return; }
    if (!url) { toast.error("Enter layer URL"); return; }

    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        toast.error("URL must start with http or https");
        return;
      }
    } catch {
      toast.error("Please enter a valid URL");
      return;
    }

    const updated = [
      ...overlayLayers,
      { id: `custom_${Date.now()}`, name, url, type: newLayerType, visible: true },
    ];

    persistOverlayLayers(updated);
    setNewLayerName("");
    setNewLayerUrl("");
    toast.success("Overlay layer added");
  };

  const handleRemoveOverlayLayer = (id: string) => {
    const updated = overlayLayers.filter(layer => layer.id !== id);
    persistOverlayLayers(updated);
  };

  const handleToggleOverlayLayer = (id: string) => {
    const updated = overlayLayers.map(layer => layer.id === id ? { ...layer, visible: !layer.visible } : layer);
    persistOverlayLayers(updated);
  };

  const handleSetOverlayLayerVisibility = (id: string, visible: boolean) => {
    const updated = overlayLayers.map(layer => layer.id === id ? { ...layer, visible } : layer);
    persistOverlayLayers(updated);
  };

  const overlayVisibility = useMemo(
    () => Object.fromEntries(overlayLayers.map(layer => [layer.id, layer.visible])),
    [overlayLayers],
  );

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;
  }

  return (
    <div data-map-wrapper className="w-full relative" style={{ height: "calc(100vh - 56px)" }}>
      <MapContainer center={center} zoom={7} scrollWheelZoom zoomControl maxZoom={21} style={{ height: "100%", width: "100%" }}>
        <InvalidateSize />
        <TileLayer key={activeLayer} attribution={tile.attribution} url={tile.url} maxZoom={tile.maxZoom} />
        <LayerSwitcher
          activeLayer={activeLayer}
          onChange={setActiveLayer}
          overlayVisibility={overlayVisibility}
          onOverlayToggle={handleSetOverlayLayerVisibility}
        />
        <LocateControl />
        <FullscreenControl />
        <ZoomTracker onZoom={setZoom} />
        <OverlayLayers layers={overlayLayers} visibility={overlayVisibility} />
        {points.map((p, i) => {
          const treeFups = followups.filter(f => f.original_tree_record_id === p.record_id || (f as any).record_id === p.record_id);
          const hasFollowup = treeFups.length > 0;
          return (
            <Marker key={p.record_id || i} position={[p.lat, p.lng]} icon={treeIconForStatus(zoom, hasFollowup)}>
              <Popup maxWidth={360} className="modern-tree-popup">
                <TreePopup tree={p} index={i} followups={treeFups} />
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      <button
        onClick={() => setShowSettings(true)}
        className="absolute top-3 right-3 z-[1000] bg-card border border-border rounded-lg p-2 shadow-md hover:bg-secondary transition-colors"
        title="Popup Settings"
      >
        <Settings className="w-5 h-5 text-foreground" />
      </button>

      {showSettings && (
        <div className="absolute top-0 right-0 z-[1001] w-72 h-full bg-card border-l border-border shadow-xl overflow-y-auto">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h3 className="font-bold text-sm text-foreground">Popup Settings</h3>
            <button onClick={() => setShowSettings(false)} className="p-1 hover:bg-muted rounded-lg">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          <div className="p-4 space-y-2">
            <p className="text-xs text-muted-foreground mb-3">Choose which fields appear in marker popups.</p>
            {[{ key: "status", label: "Status Badge" }, { key: "photo", label: "Photo Thumbnail" }].map(item => (
              <label key={item.key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                <input type="checkbox" checked={popupFields.includes(item.key)} onChange={() => toggleField(item.key)}
                  className="w-4 h-4 rounded accent-primary" />
                <span className="text-sm font-medium text-foreground">{item.label}</span>
              </label>
            ))}
            {ALL_POPUP_FIELDS.map(field => (
              <label key={field.key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                <input type="checkbox" checked={popupFields.includes(field.key)} onChange={() => toggleField(field.key)}
                  className="w-4 h-4 rounded accent-primary" />
                <span className="text-muted-foreground shrink-0">{field.icon}</span>
                <span className="text-sm font-medium text-foreground">{field.label}</span>
              </label>
            ))}

            <div className="mt-4 pt-4 border-t border-border space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" />
                <h4 className="font-semibold text-sm text-foreground">Map Overlay Layers</h4>
              </div>
              <p className="text-[11px] text-muted-foreground">Add GeoJSON or WMTS URLs and toggle them on/off.</p>

              {overlayLayers.length > 0 && (
                <div className="space-y-2">
                  {overlayLayers.map(layer => (
                    <div key={layer.id} className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2">
                      <input
                        type="checkbox"
                        checked={layer.visible}
                        onChange={() => handleToggleOverlayLayer(layer.id)}
                        className="w-4 h-4 rounded accent-primary"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">{layer.name}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{(layer.type || "geojson").toUpperCase()}</p>
                      </div>
                      <button
                        onClick={() => handleRemoveOverlayLayer(layer.id)}
                        className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        title="Remove layer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <input
                value={newLayerName}
                onChange={(e) => setNewLayerName(e.target.value)}
                placeholder="Layer name"
                className="input-field h-9 text-xs"
              />
              <input
                value={newLayerUrl}
                onChange={(e) => setNewLayerUrl(e.target.value)}
                placeholder="https://example.com/layer.geojson"
                className="input-field h-9 text-xs"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setNewLayerType("geojson")}
                  className={`h-8 rounded-lg text-xs font-semibold ${newLayerType === "geojson" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  GeoJSON
                </button>
                <button
                  onClick={() => setNewLayerType("wmts")}
                  className={`h-8 rounded-lg text-xs font-semibold ${newLayerType === "wmts" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  WMTS
                </button>
              </div>

              <button
                onClick={handleAddOverlayLayer}
                className="flex items-center justify-center gap-2 w-full py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold text-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Add Overlay Layer
              </button>
            </div>
          </div>

          <div className="p-4 border-t border-border">
            <button onClick={handleSaveSettings}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm">
              <Save className="w-4 h-4" /> Save Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
