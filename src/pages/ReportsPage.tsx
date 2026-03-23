import { useEffect, useState, useMemo, useCallback } from "react";
import { fetchTreeRecords, fetchFollowups } from "@/services/api";
import { TreeSubmission, TreeFollowup } from "@/types/tree";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2, TreePine, AlertTriangle, BarChart3, FileCheck, Search, X,
  LayoutGrid, Table as TableIcon, ChevronDown, ChevronUp, MapPin,
  Calendar, Camera, TrendingUp, HeartPulse, Skull, Eye,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line,
} from "recharts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// ─── helpers ───────────────────────────────────────────────────
function fmtDate(d: string | undefined) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
  } catch { return d; }
}

function daysSince(d: string | undefined) {
  if (!d) return 0;
  return Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
}

function getTreePhoto(tree: TreeSubmission) {
  return tree.reference_photo_at_planting || (tree as any).reference_photo || "";
}

function statusColor(s: string) {
  const l = s?.toLowerCase() || "";
  if (l === "alive") return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
  if (l === "dead") return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
  return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
}

function healthColor(h: string) {
  const l = h?.toLowerCase() || "";
  if (l === "excellent") return "text-emerald-600";
  if (l === "good") return "text-green-600";
  if (l === "fair") return "text-amber-600";
  return "text-red-600";
}

const PIE_COLORS = ["#22c55e", "#ef4444", "#f59e0b", "#6366f1"];

// ─── types ─────────────────────────────────────────────────────
interface EnrichedTree {
  tree: TreeSubmission;
  followups: TreeFollowup[];
  latest: TreeFollowup | null;
  earliest: TreeFollowup | null;
  followupCount: number;
  daysSincePlanting: number;
}

interface FraudFlag {
  followup: TreeFollowup;
  tree: TreeSubmission;
  flags: string[];
  status: "Valid" | "Suspicious" | "Needs Verification";
}

// ─── component ─────────────────────────────────────────────────
export default function ReportsPage() {
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [followups, setFollowups] = useState<TreeFollowup[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"table" | "card">("card");
  const [timelineTree, setTimelineTree] = useState<EnrichedTree | null>(null);
  const [mainFilter, setMainFilter] = useState<"all" | "1" | "2+" | "0">("all");
  const [fraudFilter, setFraudFilter] = useState<"all" | "suspicious">("all");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    Promise.all([fetchTreeRecords(), fetchFollowups()])
      .then(([t, f]) => { setTrees(t); setFollowups(f); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Build enriched data
  const enriched = useMemo<EnrichedTree[]>(() => {
    const fuMap = new Map<string, TreeFollowup[]>();
    followups.forEach(fu => {
      const key = fu.original_tree_record_id;
      if (!fuMap.has(key)) fuMap.set(key, []);
      fuMap.get(key)!.push(fu);
    });

    return trees.map(tree => {
      const fus = (fuMap.get(tree.record_id) || []).sort(
        (a, b) => new Date(a.followup_submission_date).getTime() - new Date(b.followup_submission_date).getTime()
      );
      return {
        tree,
        followups: fus,
        latest: fus.length ? fus[fus.length - 1] : null,
        earliest: fus.length ? fus[0] : null,
        followupCount: fus.length,
        daysSincePlanting: daysSince(tree.plantation_date || tree.submission_date),
      };
    });
  }, [trees, followups]);

  // Filtered for main report
  const mainFiltered = useMemo(() => {
    let list = enriched;
    if (mainFilter === "all") list = list.filter(e => e.followupCount > 0);
    else if (mainFilter === "1") list = list.filter(e => e.followupCount === 1);
    else if (mainFilter === "2+") list = list.filter(e => e.followupCount >= 2);
    else if (mainFilter === "0") list = list.filter(e => e.followupCount === 0);

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter(e =>
        e.tree.record_id?.toLowerCase().includes(q) ||
        e.tree.planter_name?.toLowerCase().includes(q) ||
        e.tree.tree_species?.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => {
      const da = a.latest?.followup_submission_date || "";
      const db = b.latest?.followup_submission_date || "";
      return db.localeCompare(da);
    });
  }, [enriched, mainFilter, searchTerm]);

  // Second upload report
  const secondUpload = useMemo(() =>
    enriched.filter(e => e.followupCount > 0).sort((a, b) => {
      const da = a.earliest?.followup_submission_date || "";
      const db = b.earliest?.followup_submission_date || "";
      return db.localeCompare(da);
    }), [enriched]);

  // Fraud checks
  const fraudFlags = useMemo<FraudFlag[]>(() => {
    const results: FraudFlag[] = [];

    enriched.forEach(e => {
      e.followups.forEach((fu, idx) => {
        const flags: string[] = [];

        // GPS mismatch
        const tLat = parseFloat(e.tree.latitude);
        const tLng = parseFloat(e.tree.longitude);
        const fuLat = parseFloat((fu as any).latitude || "");
        const fuLng = parseFloat((fu as any).longitude || "");
        if (!isNaN(fuLat) && !isNaN(fuLng) && !isNaN(tLat) && !isNaN(tLng)) {
          const dist = Math.sqrt(Math.pow(fuLat - tLat, 2) + Math.pow(fuLng - tLng, 2)) * 111_000;
          if (dist > 500) flags.push(`GPS mismatch (~${Math.round(dist)}m)`);
        } else if (isNaN(fuLat) || isNaN(fuLng)) {
          flags.push("Missing GPS");
        }

        // Time gap
        const prev = idx > 0 ? e.followups[idx - 1] : null;
        const prevDate = prev ? new Date(prev.followup_submission_date) : new Date(e.tree.plantation_date || e.tree.submission_date);
        const fuDate = new Date(fu.followup_submission_date);
        const gapDays = Math.floor((fuDate.getTime() - prevDate.getTime()) / 86_400_000);
        if (gapDays < 30) flags.push(`Short gap (${gapDays}d)`);

        // No growth
        if (prev && fu.current_tree_height && prev.current_tree_height) {
          const curr = parseFloat(fu.current_tree_height);
          const prevH = parseFloat(prev.current_tree_height);
          if (!isNaN(curr) && !isNaN(prevH)) {
            if (curr <= prevH && curr > 0) flags.push("No growth detected");
            if (curr > prevH * 3 && prevH > 0) flags.push("Unrealistic growth spike");
          }
        }

        // Duplicate photo URL
        if (fu.followup_photo) {
          const dupes = followups.filter(f => f.followup_record_id !== fu.followup_record_id && f.followup_photo === fu.followup_photo);
          if (dupes.length > 0) flags.push(`Duplicate photo (${dupes.length} match)`);
        }

        const status: FraudFlag["status"] = flags.length >= 2 ? "Suspicious" : flags.length === 1 ? "Needs Verification" : "Valid";
        results.push({ followup: fu, tree: e.tree, flags, status });
      });
    });

    return results;
  }, [enriched, followups]);

  const filteredFraud = useMemo(() =>
    fraudFilter === "suspicious" ? fraudFlags.filter(f => f.status !== "Valid") : fraudFlags,
    [fraudFlags, fraudFilter]);

  // Dashboard stats
  const stats = useMemo(() => {
    const withFu = enriched.filter(e => e.followupCount > 0);
    const latestStatuses = withFu.map(e => e.latest!.survival_status?.toLowerCase());
    const alive = latestStatuses.filter(s => s === "alive").length;
    const dead = latestStatuses.filter(s => s === "dead").length;
    const noFu = enriched.filter(e => e.followupCount === 0).length;
    const suspicious = fraudFlags.filter(f => f.status !== "Valid").length;

    // Avg growth
    let totalGrowth = 0, growthCount = 0;
    withFu.forEach(e => {
      const init = parseFloat(e.tree.initial_tree_height || "0");
      const curr = parseFloat(e.latest!.current_tree_height || "0");
      if (curr > init && init > 0) { totalGrowth += curr - init; growthCount++; }
    });

    // Top locations
    const locMap = new Map<string, number>();
    enriched.forEach(e => {
      const loc = e.tree.district || e.tree.upazila || "Unknown";
      locMap.set(loc, (locMap.get(loc) || 0) + 1);
    });
    const topLocations = [...locMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    // Timeline data
    const monthMap = new Map<string, number>();
    followups.forEach(fu => {
      const d = new Date(fu.followup_submission_date);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthMap.set(key, (monthMap.get(key) || 0) + 1);
    });
    const timelineData = [...monthMap.entries()].sort().map(([m, c]) => ({ month: m, count: c }));

    return {
      total: enriched.length,
      withFollowup: withFu.length,
      followupPct: enriched.length ? ((withFu.length / enriched.length) * 100).toFixed(1) : "0",
      alive, dead, noFu, suspicious,
      avgGrowth: growthCount ? (totalGrowth / growthCount).toFixed(1) : "0",
      topLocations,
      timelineData,
      survivalData: [
        { name: "Alive", value: alive },
        { name: "Dead", value: dead },
        { name: "Other", value: withFu.length - alive - dead },
      ].filter(d => d.value > 0),
    };
  }, [enriched, fraudFlags, followups]);

  const openTimeline = useCallback((e: EnrichedTree) => setTimelineTree(e), []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading reports…</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 pb-28">
      <h1 className="text-2xl font-bold text-foreground mb-1">📊 Tree Reports</h1>
      <p className="text-sm text-muted-foreground mb-6">Monitoring, verification & analytics</p>

      <Tabs defaultValue="dashboard" className="space-y-4">
        <TabsList className="grid grid-cols-4 w-full">
          <TabsTrigger value="dashboard" className="text-xs"><BarChart3 size={14} className="mr-1" />Dashboard</TabsTrigger>
          <TabsTrigger value="main" className="text-xs"><TreePine size={14} className="mr-1" />Follow-up</TabsTrigger>
          <TabsTrigger value="second" className="text-xs"><Camera size={14} className="mr-1" />2nd Upload</TabsTrigger>
          <TabsTrigger value="fraud" className="text-xs"><AlertTriangle size={14} className="mr-1" />Verify</TabsTrigger>
        </TabsList>

        {/* ═══════ DASHBOARD ═══════ */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Total Trees", value: stats.total, icon: TreePine, color: "text-primary" },
              { label: "With Follow-up", value: `${stats.withFollowup} (${stats.followupPct}%)`, icon: FileCheck, color: "text-emerald-600" },
              { label: "Alive", value: stats.alive, icon: HeartPulse, color: "text-emerald-600" },
              { label: "Dead", value: stats.dead, icon: Skull, color: "text-red-600" },
              { label: "No Follow-up", value: stats.noFu, icon: AlertTriangle, color: "text-amber-600" },
              { label: "Avg Growth", value: `${stats.avgGrowth} in`, icon: TrendingUp, color: "text-blue-600" },
              { label: "Suspicious", value: stats.suspicious, icon: AlertTriangle, color: "text-red-600" },
              { label: "Top Location", value: stats.topLocations[0]?.[0] || "—", icon: MapPin, color: "text-primary" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="rounded-xl border bg-card p-4">
                <Icon size={20} className={`${color} mb-2`} />
                <p className="text-lg font-bold text-foreground">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid md:grid-cols-2 gap-4">
            {stats.survivalData.length > 0 && (
              <div className="rounded-xl border bg-card p-4">
                <h3 className="text-sm font-semibold mb-3">Survival Status</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={stats.survivalData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name}: ${value}`}>
                      {stats.survivalData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {stats.timelineData.length > 0 && (
              <div className="rounded-xl border bg-card p-4">
                <h3 className="text-sm font-semibold mb-3">Follow-ups Over Time</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={stats.timelineData}>
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {stats.topLocations.length > 0 && (
              <div className="rounded-xl border bg-card p-4 md:col-span-2">
                <h3 className="text-sm font-semibold mb-3">Top Locations</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={stats.topLocations.map(([name, count]) => ({ name, count }))}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ═══════ MAIN FOLLOW-UP REPORT ═══════ */}
        <TabsContent value="main" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search tree ID, planter, species…"
                className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
              {searchTerm && <button onClick={() => setSearchTerm("")} className="absolute right-2 top-1/2 -translate-y-1/2"><X size={14} /></button>}
            </div>
            <div className="flex gap-1">
              {(["all", "1", "2+", "0"] as const).map(f => (
                <Button key={f} size="sm" variant={mainFilter === f ? "default" : "outline"} onClick={() => setMainFilter(f)} className="text-xs">
                  {f === "all" ? "With F/U" : f === "0" ? "No F/U" : `${f} F/U`}
                </Button>
              ))}
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant={viewMode === "card" ? "default" : "outline"} onClick={() => setViewMode("card")}><LayoutGrid size={14} /></Button>
              <Button size="sm" variant={viewMode === "table" ? "default" : "outline"} onClick={() => setViewMode("table")}><TableIcon size={14} /></Button>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">{mainFiltered.length} trees found</p>

          {viewMode === "card" ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {mainFiltered.map(e => (
                <div key={e.tree.record_id} className="rounded-xl border bg-card p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => openTimeline(e)}>
                  <div className="flex gap-3 mb-3">
                    {getTreePhoto(e.tree) && (
                      <img src={getTreePhoto(e.tree)} alt="Original" className="w-16 h-16 rounded-lg object-cover border" />
                    )}
                    {e.latest?.followup_photo && (
                      <img src={e.latest.followup_photo} alt="Latest" className="w-16 h-16 rounded-lg object-cover border" />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground truncate">{e.tree.planter_name || "Unknown"}</p>
                  <p className="text-xs text-muted-foreground">ID: {e.tree.record_id}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <Badge variant="outline" className="text-[10px]">{e.tree.tree_species}</Badge>
                    {e.latest && <Badge className={`text-[10px] ${statusColor(e.latest.survival_status)}`}>{e.latest.survival_status}</Badge>}
                    <Badge variant="outline" className="text-[10px]">{e.followupCount} follow-up{e.followupCount !== 1 ? "s" : ""}</Badge>
                  </div>
                  <div className="mt-2 text-[11px] text-muted-foreground space-y-0.5">
                    <p>📅 Planted: {fmtDate(e.tree.plantation_date)}</p>
                    {e.latest && <p>🔄 Latest: {fmtDate(e.latest.followup_submission_date)}</p>}
                    {e.latest?.current_tree_height && <p>📏 Height: {e.latest.current_tree_height} inches</p>}
                    <p>⏱ {e.daysSincePlanting} days since planting</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    {["Tree ID", "Planter", "Species", "Planted", "F/U Count", "Latest F/U", "Height", "Status", "Health", "Days"].map(h => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {mainFiltered.map(e => (
                    <tr key={e.tree.record_id} className="hover:bg-muted/30 cursor-pointer" onClick={() => openTimeline(e)}>
                      <td className="px-3 py-2 font-mono">{e.tree.record_id?.slice(-8)}</td>
                      <td className="px-3 py-2">{e.tree.planter_name}</td>
                      <td className="px-3 py-2">{e.tree.tree_species}</td>
                      <td className="px-3 py-2">{fmtDate(e.tree.plantation_date)}</td>
                      <td className="px-3 py-2 text-center">{e.followupCount}</td>
                      <td className="px-3 py-2">{fmtDate(e.latest?.followup_submission_date)}</td>
                      <td className="px-3 py-2">{e.latest?.current_tree_height ? `${e.latest.current_tree_height} in` : "—"}</td>
                      <td className="px-3 py-2"><span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${statusColor(e.latest?.survival_status || "")}`}>{e.latest?.survival_status || "—"}</span></td>
                      <td className="px-3 py-2"><span className={healthColor(e.latest?.current_health_status || "")}>{e.latest?.current_health_status || "—"}</span></td>
                      <td className="px-3 py-2">{e.daysSincePlanting}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* ═══════ SECOND UPLOAD REPORT ═══════ */}
        <TabsContent value="second" className="space-y-4">
          <h2 className="text-lg font-semibold">Second Upload Report</h2>
          <p className="text-xs text-muted-foreground">{secondUpload.length} trees with at least one follow-up</p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {secondUpload.map(e => {
              const fu = e.earliest!;
              return (
                <div key={e.tree.record_id} className="rounded-xl border bg-card p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => openTimeline(e)}>
                  <div className="flex gap-3 mb-3">
                    {getTreePhoto(e.tree) && (
                      <div className="text-center">
                        <img src={getTreePhoto(e.tree)} alt="Original" className="w-20 h-20 rounded-lg object-cover border" />
                        <p className="text-[9px] text-muted-foreground mt-1">Planting</p>
                      </div>
                    )}
                    {fu.followup_photo && (
                      <div className="text-center">
                        <img src={fu.followup_photo} alt="2nd" className="w-20 h-20 rounded-lg object-cover border" />
                        <p className="text-[9px] text-muted-foreground mt-1">2nd Upload</p>
                      </div>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground">{e.tree.planter_name}</p>
                  <p className="text-xs text-muted-foreground">ID: {e.tree.record_id}</p>
                  <div className="mt-2 text-[11px] text-muted-foreground space-y-0.5">
                    <p>📅 Planted: {fmtDate(e.tree.plantation_date)}</p>
                    <p>🔄 2nd Upload: {fmtDate(fu.followup_submission_date)}</p>
                    {fu.current_tree_height && <p>📏 Height: {fu.current_tree_height} inches</p>}
                    <div className="flex gap-2 mt-1">
                      <Badge className={`text-[10px] ${statusColor(fu.survival_status)}`}>{fu.survival_status}</Badge>
                      <span className={`text-[10px] font-medium ${healthColor(fu.current_health_status)}`}>{fu.current_health_status}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        {/* ═══════ FRAUD / VERIFICATION REPORT ═══════ */}
        <TabsContent value="fraud" className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-semibold">Verification Report</h2>
            <div className="flex gap-1 ml-auto">
              <Button size="sm" variant={fraudFilter === "all" ? "default" : "outline"} onClick={() => setFraudFilter("all")} className="text-xs">All</Button>
              <Button size="sm" variant={fraudFilter === "suspicious" ? "default" : "outline"} onClick={() => setFraudFilter("suspicious")} className="text-xs">⚠ Suspicious Only</Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{filteredFraud.length} records • {fraudFlags.filter(f => f.status !== "Valid").length} flagged</p>

          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-xs">
              <thead className="bg-muted/50">
                <tr>
                  {["Tree ID", "F/U Date", "Photo", "Prev Photo", "Time Gap", "Flags", "Status"].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredFraud.map((f, i) => {
                  const fuIdx = enriched.find(e => e.tree.record_id === f.tree.record_id)?.followups.indexOf(f.followup) ?? 0;
                  const prevPhoto = fuIdx > 0
                    ? enriched.find(e => e.tree.record_id === f.tree.record_id)?.followups[fuIdx - 1]?.followup_photo
                    : getTreePhoto(f.tree);

                  return (
                    <tr key={`${f.followup.followup_record_id}-${i}`} className={f.status !== "Valid" ? "bg-red-50/50 dark:bg-red-950/20" : ""}>
                      <td className="px-3 py-2 font-mono">{f.tree.record_id?.slice(-8)}</td>
                      <td className="px-3 py-2">{fmtDate(f.followup.followup_submission_date)}</td>
                      <td className="px-3 py-2">
                        {f.followup.followup_photo && <img src={f.followup.followup_photo} alt="" className="w-10 h-10 rounded object-cover" />}
                      </td>
                      <td className="px-3 py-2">
                        {prevPhoto && <img src={prevPhoto} alt="" className="w-10 h-10 rounded object-cover" />}
                      </td>
                      <td className="px-3 py-2">{(() => {
                        const prev = fuIdx > 0
                          ? enriched.find(e => e.tree.record_id === f.tree.record_id)?.followups[fuIdx - 1]?.followup_submission_date
                          : f.tree.plantation_date;
                        return prev ? `${daysSince(prev) - daysSince(f.followup.followup_submission_date)}d` : "—";
                      })()}</td>
                      <td className="px-3 py-2">
                        {f.flags.length === 0 ? <span className="text-emerald-600">✓ Clean</span> : (
                          <div className="space-y-0.5">
                            {f.flags.map((fl, j) => (
                              <p key={j} className="text-red-600">⚠ {fl}</p>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Badge className={`text-[10px] ${f.status === "Valid" ? "bg-emerald-100 text-emerald-800" : f.status === "Suspicious" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                          {f.status}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* ═══════ TIMELINE DIALOG ═══════ */}
      <Dialog open={!!timelineTree} onOpenChange={() => setTimelineTree(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TreePine size={18} className="text-primary" />
              Tree Timeline — {timelineTree?.tree.record_id}
            </DialogTitle>
          </DialogHeader>
          {timelineTree && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                <p><strong>Planter:</strong> {timelineTree.tree.planter_name}</p>
                <p><strong>Species:</strong> {timelineTree.tree.tree_species}</p>
                <p><strong>Location:</strong> {timelineTree.tree.district}, {timelineTree.tree.upazila}</p>
              </div>

              {/* Timeline */}
              <div className="relative pl-6 space-y-6">
                <div className="absolute left-2 top-2 bottom-2 w-0.5 bg-border" />

                {/* Planting event */}
                <div className="relative">
                  <div className="absolute -left-4 w-3 h-3 rounded-full bg-primary border-2 border-background" />
                  <div className="rounded-lg border bg-card p-3">
                    <p className="text-xs font-semibold text-primary mb-1">🌱 Planted — {fmtDate(timelineTree.tree.plantation_date)}</p>
                    {getTreePhoto(timelineTree.tree) && (
                      <img src={getTreePhoto(timelineTree.tree)} alt="Planting" className="w-full max-w-xs rounded-lg border mt-2" />
                    )}
                    <div className="mt-2 text-[11px] text-muted-foreground">
                      {timelineTree.tree.initial_tree_height && <p>Height: {timelineTree.tree.initial_tree_height} inches</p>}
                      <p>Health: {timelineTree.tree.health_condition_at_planting}</p>
                    </div>
                  </div>
                </div>

                {/* Follow-ups */}
                {timelineTree.followups.map((fu, idx) => (
                  <div key={fu.followup_record_id} className="relative">
                    <div className={`absolute -left-4 w-3 h-3 rounded-full border-2 border-background ${
                      fu.survival_status?.toLowerCase() === "alive" ? "bg-emerald-500" :
                      fu.survival_status?.toLowerCase() === "dead" ? "bg-red-500" : "bg-amber-500"
                    }`} />
                    <div className="rounded-lg border bg-card p-3">
                      <p className="text-xs font-semibold mb-1">
                        🔄 Follow-up #{idx + 1} — {fmtDate(fu.followup_submission_date)}
                      </p>
                      {fu.followup_photo && (
                        <img src={fu.followup_photo} alt={`Follow-up ${idx + 1}`} className="w-full max-w-xs rounded-lg border mt-2" />
                      )}
                      <div className="mt-2 text-[11px] text-muted-foreground space-y-0.5">
                        {fu.current_tree_height && <p>Height: {fu.current_tree_height} inches</p>}
                        <p>Status: <span className={statusColor(fu.survival_status)}>{fu.survival_status}</span></p>
                        <p>Health: <span className={healthColor(fu.current_health_status)}>{fu.current_health_status}</span></p>
                        {fu.user_comment && <p>Note: {fu.user_comment}</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
