import { useState } from "react";
import { Layers, Eye, EyeOff, ChevronDown, ChevronUp } from "lucide-react";
import { TILE_LAYERS, LayerName, getOverlayLayers, OverlayLayer } from "@/utils/mapLayers";

interface Props {
  activeLayer: LayerName;
  onChange: (layer: LayerName) => void;
  overlayVisibility?: Record<string, boolean>;
  onOverlayToggle?: (id: string, visible: boolean) => void;
  onOverlayToggleAll?: (visible: boolean) => void;
}

export default function LayerSwitcher({ activeLayer, onChange, overlayVisibility, onOverlayToggle, onOverlayToggleAll }: Props) {
  const [open, setOpen] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [overlays, setOverlays] = useState<OverlayLayer[]>([]);

  const handleToggle = () => {
    setOpen((v) => { if (!v) setOverlays(getOverlayLayers()); return !v; });
  };

  return (
    <>
      <button type="button" onClick={handleToggle}
        className="absolute top-3 right-14 z-[1000] bg-card border border-border rounded-lg p-2 shadow-md hover:bg-secondary transition-colors"
        title="Switch map layer">
        <Layers className="w-5 h-5 text-primary" />
      </button>
      {open && (
        <div className="absolute top-12 right-3 z-[1000] bg-card border border-border rounded-lg shadow-lg p-1 min-w-[180px] max-h-[70vh] overflow-y-auto">
          <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Base Map</p>
          {(Object.keys(TILE_LAYERS) as LayerName[]).map((name) => (
            <button key={name} type="button" onClick={() => onChange(name)}
              className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                activeLayer === name ? "bg-primary text-primary-foreground font-medium" : "hover:bg-muted text-foreground"
              }`}>
              {name}
            </button>
          ))}
          {overlays.length > 0 && (
            <>
              <div className="border-t border-border my-1" />
              <button type="button" onClick={() => setOverlayOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:bg-muted rounded-md">
                Overlays {overlayOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {overlayOpen && overlays.map((layer) => {
                const vis = overlayVisibility?.[layer.id] !== false;
                return (
                  <button key={layer.id} type="button" onClick={() => onOverlayToggle?.(layer.id, !vis)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md hover:bg-muted text-foreground">
                    {vis ? <Eye className="w-3.5 h-3.5 text-primary" /> : <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />}
                    <span className="truncate">{layer.name}</span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </>
  );
}
