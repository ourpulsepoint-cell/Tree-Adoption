import { useState, useEffect, useCallback } from "react";
import { GeoLocation } from "@/types/tree";

export function useGeolocation() {
  const [geo, setGeo] = useState<GeoLocation>({
    latitude: null,
    longitude: null,
    loading: true,
    error: null,
  });

  const updatePosition = useCallback((lat: number, lng: number) => {
    setGeo({ latitude: lat, longitude: lng, loading: false, error: null });
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setGeo(prev => ({ ...prev, loading: false, error: "Geolocation not supported." }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, loading: false, error: null });
      },
      (err) => {
        console.error("Geolocation error:", err.message);
        setGeo(prev => ({ ...prev, loading: false, error: "Location permission denied. Enter manually." }));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  return { geo, updatePosition };
}
