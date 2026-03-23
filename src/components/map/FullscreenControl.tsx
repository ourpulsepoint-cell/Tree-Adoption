import { useState, useCallback, useEffect } from "react";
import { useMap } from "react-leaflet";
import { Maximize, Minimize } from "lucide-react";

export default function FullscreenControl() {
  const map = useMap();
  const [isFs, setIsFs] = useState(false);

  const toggle = useCallback(() => {
    const el = map.getContainer().closest("[data-map-wrapper]") as HTMLElement || map.getContainer();
    if (!document.fullscreenElement) el.requestFullscreen?.().then(() => setIsFs(true)).catch(() => {});
    else document.exitFullscreen?.().then(() => setIsFs(false)).catch(() => {});
  }, [map]);

  useEffect(() => {
    const handler = () => { setIsFs(!!document.fullscreenElement); setTimeout(() => map.invalidateSize(), 200); };
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, [map]);

  return (
    <button type="button" onClick={toggle}
      className="absolute top-3 left-3 z-[1000] bg-card border border-border rounded-lg p-2 shadow-md hover:bg-secondary transition-colors"
      title={isFs ? "Exit fullscreen" : "Fullscreen"}>
      {isFs ? <Minimize className="w-5 h-5 text-primary" /> : <Maximize className="w-5 h-5 text-primary" />}
    </button>
  );
}
