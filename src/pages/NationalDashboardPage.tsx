import { useEffect, useState } from "react";
import { fetchTreeRecords } from "@/services/api";
import { TreeSubmission } from "@/types/tree";
import { POINTS_CONFIG, DEFAULT_CENTER } from "@/config/app";
import { estimateCarbonKg, estimateCO2Capture, formatCarbon } from "@/utils/carbon";
import { TreePine, Users, Leaf, Award, Coins, Activity, Loader2 } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { TILE_LAYERS } from "@/utils/mapLayers";
import { iconForZoom } from "@/components/map/modernMarker";

function InvalidateSize() {
  const map = useMap();
  useEffect(() => { setTimeout(() => map.invalidateSize(), 300); }, [map]);
  return null;
}

export default function NationalDashboardPage() {
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTreeRecords().then(setTrees).catch(console.error).finally(() => setLoading(false));
  }, []);

  const totalTrees = trees.length;
  const totalUsers = new Set(trees.map(t => t.planter_user_id || t.mobile_number)).size;
  const aliveTrees = trees.filter(t => t.status !== "dead" as any).length;
  const deadTrees = totalTrees - aliveTrees;
  const survivalPct = totalTrees > 0 ? Math.round((aliveTrees / totalTrees) * 100) : 0;
  const totalPoints = trees.reduce((s, t) => s + (Number(t.points_earned) || POINTS_CONFIG.plantation_submission), 0);

  const totalCarbon = trees.reduce((s, t) => {
    const months = t.plantation_date ? Math.max(0, (Date.now() - new Date(t.plantation_date).getTime()) / (1000 * 60 * 60 * 24 * 30)) : 6;
    return s + estimateCarbonKg(t.tree_species, months, true);
  }, 0);
  const totalCO2 = estimateCO2Capture(totalCarbon);

  // District summary
  const districtMap = new Map<string, number>();
  trees.forEach(t => { const d = t.district || "Unknown"; districtMap.set(d, (districtMap.get(d) || 0) + 1); });
  const districtList = Array.from(districtMap.entries()).sort((a, b) => b[1] - a[1]);

  // Species summary
  const speciesMap = new Map<string, number>();
  trees.forEach(t => { const s = t.tree_species || "Unknown"; speciesMap.set(s, (speciesMap.get(s) || 0) + 1); });
  const speciesList = Array.from(speciesMap.entries()).sort((a, b) => b[1] - a[1]);

  const mapPoints = trees
    .filter(t => t.latitude && t.longitude)
    .map(t => ({ ...t, lat: parseFloat(t.latitude), lng: parseFloat(t.longitude) }))
    .filter(p => !isNaN(p.lat) && !isNaN(p.lng));

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-12">
      <h2 className="section-header">🇧🇩 National Tree Dashboard</h2>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <div className="stat-card"><TreePine className="w-6 h-6 text-primary mb-1" /><p className="stat-value">{totalTrees.toLocaleString()}</p><p className="stat-label">Total Trees</p></div>
        <div className="stat-card"><Activity className="w-6 h-6 text-success mb-1" /><p className="stat-value">{aliveTrees.toLocaleString()}</p><p className="stat-label">Active Trees</p></div>
        <div className="stat-card"><Users className="w-6 h-6 text-info mb-1" /><p className="stat-value">{totalUsers}</p><p className="stat-label">Participants</p></div>
        <div className="stat-card"><Leaf className="w-6 h-6 text-success mb-1" /><p className="stat-value">{formatCarbon(totalCO2)}</p><p className="stat-label">CO₂ Captured</p></div>
        <div className="stat-card"><Award className="w-6 h-6 text-accent mb-1" /><p className="stat-value">{totalPoints.toLocaleString()}</p><p className="stat-label">Points Generated</p></div>
        <div className="stat-card">
          <div className="text-2xl font-bold text-foreground">{survivalPct}%</div>
          <p className="stat-label">Survival Rate</p>
        </div>
      </div>

      {/* Map */}
      <div className="mb-6">
        <h3 className="font-bold text-foreground mb-3">Tree Locations</h3>
        <div data-map-wrapper className="w-full h-80 rounded-xl overflow-hidden border shadow-sm">
          <MapContainer center={DEFAULT_CENTER} zoom={7} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
            <InvalidateSize />
            <TileLayer url={TILE_LAYERS["Google Road"].url} attribution="&copy; Google" />
            {mapPoints.slice(0, 500).map((p, i) => (
              <Marker key={p.record_id || i} position={[p.lat, p.lng]} icon={iconForZoom(7)}>
                <Popup>
                  <div className="text-xs">
                    <b>{p.tree_species}</b><br />{p.district}<br />Planted: {p.plantation_date}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>

      {/* District & Species summaries */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <h3 className="font-bold text-foreground mb-3">By District</h3>
          <div className="space-y-1">
            {districtList.slice(0, 10).map(([d, c]) => (
              <div key={d} className="flex items-center justify-between p-2 rounded-lg border bg-card text-sm">
                <span>{d}</span><span className="font-bold text-primary">{c}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-bold text-foreground mb-3">By Species</h3>
          <div className="space-y-1">
            {speciesList.slice(0, 10).map(([s, c]) => (
              <div key={s} className="flex items-center justify-between p-2 rounded-lg border bg-card text-sm">
                <span>{s}</span><span className="font-bold text-primary">{c}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
