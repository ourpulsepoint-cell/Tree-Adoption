import { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import { Locate, MapPin } from "lucide-react";
import { TILE_LAYERS, LayerName } from "@/utils/mapLayers";
import { modernIcon } from "@/components/map/modernMarker";
import LayerSwitcher from "@/components/map/LayerSwitcher";
import FullscreenControl from "@/components/map/FullscreenControl";

export interface GeoAddress {
  display_name: string;
  district: string;
  upazila: string;
}

interface Props {
  latitude: number | null;
  longitude: number | null;
  onPositionChange: (lat: number, lng: number) => void;
  onAddressChange?: (address: GeoAddress) => void;
  loading?: boolean;
}

async function reverseGeocode(lat: number, lng: number): Promise<GeoAddress> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { headers: { "Accept-Language": "en" } });
    const data = await res.json();
    const addr = data.address || {};
    return {
      display_name: data.display_name || "",
      district: addr.county || addr.state_district || addr.city || addr.district || "",
      upazila: addr.suburb || addr.town || addr.municipality || addr.city_district || "",
    };
  } catch { return { display_name: "", district: "", upazila: "" }; }
}

function MapClickHandler({ onPositionChange }: { onPositionChange: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onPositionChange(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  const prevRef = useRef("");
  useEffect(() => { setTimeout(() => map.invalidateSize(), 200); }, [map]);
  useEffect(() => {
    const key = `${lat},${lng}`;
    if (key !== prevRef.current) { prevRef.current = key; map.setView([lat, lng], map.getZoom()); }
  }, [lat, lng, map]);
  return null;
}

function LocateButton({ onLocate }: { onLocate: (lat: number, lng: number) => void }) {
  const map = useMap();
  return (
    <button type="button"
      onClick={() => navigator.geolocation?.getCurrentPosition((p) => { map.flyTo([p.coords.latitude, p.coords.longitude], 17, { duration: 1.2 }); onLocate(p.coords.latitude, p.coords.longitude); }, () => {}, { enableHighAccuracy: true, timeout: 10000 })}
      className="absolute bottom-3 right-3 z-[1000] bg-card border border-border rounded-lg p-2 shadow-md hover:bg-secondary transition-colors"
      title="Find my location">
      <Locate className="w-5 h-5 text-primary" />
    </button>
  );
}

export default function LocationMap({ latitude, longitude, onPositionChange, onAddressChange, loading }: Props) {
  const lat = latitude || 23.8103;
  const lng = longitude || 90.4125;
  const [activeLayer, setActiveLayer] = useState<LayerName>("Google Road");
  const [address, setAddress] = useState<GeoAddress>({ display_name: "", district: "", upazila: "" });
  const [addressLoading, setAddressLoading] = useState(false);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout>>();

  const fetchAddress = useCallback((lat: number, lng: number) => {
    clearTimeout(geocodeTimer.current);
    geocodeTimer.current = setTimeout(async () => {
      setAddressLoading(true);
      const addr = await reverseGeocode(lat, lng);
      setAddress(addr);
      onAddressChange?.(addr);
      setAddressLoading(false);
    }, 500);
  }, [onAddressChange]);

  useEffect(() => { if (latitude && longitude) fetchAddress(latitude, longitude); return () => clearTimeout(geocodeTimer.current); }, [latitude, longitude, fetchAddress]);

  if (loading) {
    return (
      <div className="w-full h-64 rounded-lg bg-muted flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Detecting location...</p>
        </div>
      </div>
    );
  }

  const tile = TILE_LAYERS[activeLayer];

  return (
    <div className="mb-4">
      <div className="flex gap-3">
        <div className="flex-1 relative">
          <div data-map-wrapper className="w-full h-72 rounded-lg overflow-hidden border shadow-sm">
            <MapContainer center={[lat, lng]} zoom={16} style={{ height: "100%", width: "100%" }} scrollWheelZoom zoomControl>
              <TileLayer key={activeLayer} attribution={tile.attribution} url={tile.url} />
              <Marker position={[lat, lng]} icon={modernIcon} draggable
                eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onPositionChange(p.lat, p.lng); } }} />
              <MapClickHandler onPositionChange={onPositionChange} />
              <RecenterMap lat={lat} lng={lng} />
              <LocateButton onLocate={onPositionChange} />
              <FullscreenControl />
              <LayerSwitcher activeLayer={activeLayer} onChange={setActiveLayer} />
            </MapContainer>
          </div>
          <div className="mt-2 flex items-start gap-2 p-2 rounded-lg bg-muted/50 border border-border">
            <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
            <p className="text-xs text-foreground leading-snug">
              {addressLoading ? <span className="text-muted-foreground italic">Fetching address...</span> : address.display_name || <span className="text-muted-foreground italic">Address will appear here</span>}
            </p>
          </div>
        </div>
        <div className="w-28 flex flex-col items-center justify-center gap-3 text-center">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Locate className="w-5 h-5 text-primary" />
          </div>
          <p className="text-xs font-semibold text-foreground leading-tight">Drag pin to refine</p>
          <p className="text-[11px] text-muted-foreground leading-snug">Or tap map to reposition</p>
        </div>
      </div>
    </div>
  );
}
