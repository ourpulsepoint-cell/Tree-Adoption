import { useMap } from "react-leaflet";
import { Locate } from "lucide-react";

export default function LocateControl() {
  const map = useMap();
  const handleClick = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => map.flyTo([pos.coords.latitude, pos.coords.longitude], 17, { duration: 1.2 }),
      () => {},
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  return (
    <button type="button" onClick={handleClick}
      className="absolute bottom-3 right-3 z-[1000] bg-card border border-border rounded-lg p-2 shadow-md hover:bg-secondary transition-colors"
      title="Find my location">
      <Locate className="w-5 h-5 text-primary" />
    </button>
  );
}
