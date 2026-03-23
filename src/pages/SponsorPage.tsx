import { useEffect, useState, useMemo } from "react";
import { fetchTreeRecords, fetchCarbonCalc } from "@/services/api";
import { TreeSubmission, CarbonCalcRow } from "@/types/tree";
import {
  TreePine, Leaf, Users, Search, Filter, Loader2,
} from "lucide-react";

export default function SponsorPage() {
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [carbonData, setCarbonData] = useState<CarbonCalcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sponsorFilter, setSponsorFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    Promise.all([fetchTreeRecords(), fetchCarbonCalc()])
      .then(([t, c]) => { setTrees(t); setCarbonData(c); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const carbonMap = useMemo(() => {
    const m = new Map<string, CarbonCalcRow>();
    carbonData.forEach(c => m.set(c.tree_id, c));
    return m;
  }, [carbonData]);

  const filtered = useMemo(() => {
    return trees.filter(t => {
      const sponsor = ((t as any).sponsor_name || "").toLowerCase();
      const loc = ((t as any).gen_area || (t as any).specific_area || t.district || "").toLowerCase();
      const pDate = t.plantation_date ? new Date(t.plantation_date) : null;
      if (sponsorFilter && !sponsor.includes(sponsorFilter.toLowerCase())) return false;
      if (locationFilter && !loc.includes(locationFilter.toLowerCase())) return false;
      if (dateFrom && pDate && pDate < new Date(dateFrom)) return false;
      if (dateTo && pDate && pDate > new Date(dateTo)) return false;
      return true;
    });
  }, [trees, sponsorFilter, locationFilter, dateFrom, dateTo]);

  const sponsorStats = useMemo(() => {
    const map = new Map<string, { trees: number; co2: number; alive: number }>();
    filtered.forEach(t => {
      const sponsor = (t as any).sponsor_name || "Unsponsored";
      if (!map.has(sponsor)) map.set(sponsor, { trees: 0, co2: 0, alive: 0 });
      const s = map.get(sponsor)!;
      s.trees++;
      const c = carbonMap.get(t.record_id);
      if (c) s.co2 += Number(c.estimated_annual_co2_kg) || 0;
      if (c?.survival_status?.toLowerCase() === "alive" || (!c && t.status !== "dead" as any)) s.alive++;
    });
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, ...data, survivalRate: data.trees > 0 ? Math.round((data.alive / data.trees) * 100) : 0 }))
      .sort((a, b) => b.trees - a.trees);
  }, [filtered, carbonMap]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading sponsor data...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-28">
      <h2 className="section-header">Sponsor Analytics</h2>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input className="input-field pl-10" placeholder="Filter by sponsor..." value={sponsorFilter} onChange={e => setSponsorFilter(e.target.value)} />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input className="input-field pl-10" placeholder="Filter by location..." value={locationFilter} onChange={e => setLocationFilter(e.target.value)} />
        </div>
        <input type="date" className="input-field" value={dateFrom} onChange={e => setDateFrom(e.target.value)} placeholder="From date" />
        <input type="date" className="input-field" value={dateTo} onChange={e => setDateTo(e.target.value)} placeholder="To date" />
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="stat-card">
          <Users className="w-5 h-5 text-primary mb-1" />
          <p className="stat-value">{sponsorStats.length}</p>
          <p className="stat-label">Sponsors</p>
        </div>
        <div className="stat-card">
          <TreePine className="w-5 h-5 text-primary mb-1" />
          <p className="stat-value">{filtered.length}</p>
          <p className="stat-label">Trees</p>
        </div>
        <div className="stat-card">
          <Leaf className="w-5 h-5 text-success mb-1" />
          <p className="stat-value">{(sponsorStats.reduce((s, x) => s + x.co2, 0) / 1000).toFixed(1)}t</p>
          <p className="stat-label">Total CO₂</p>
        </div>
      </div>

      {/* Sponsor table */}
      <div className="space-y-3">
        {sponsorStats.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No sponsor data found.</p>
        ) : (
          sponsorStats.map((s) => (
            <div key={s.name} className="field-card">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-semibold text-foreground">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.trees} trees · {s.alive} alive</p>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-success/15 text-success">
                  {s.survivalRate}% survival
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>🌿 {s.co2.toFixed(1)} kg CO₂/yr</span>
                <span>📊 {(s.co2 / 1000).toFixed(2)} tons</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
