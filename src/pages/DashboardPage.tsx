import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { fetchTreeRecords, fetchCarbonCalc, fetchCarbonDashboard } from "@/services/api";
import { TreeSubmission, CarbonCalcRow } from "@/types/tree";
import TreeStatusBadge from "@/components/TreeStatusBadge";
import { FOLLOWUP_MONTHS, POINTS_CONFIG, REDEMPTION_CONFIG } from "@/config/app";
import {
  TreePine, Clock, CheckCircle2, Award, Plus, RefreshCw, Coins, UserCircle,
  Loader2, AlertTriangle, Leaf, ShieldCheck, TrendingUp, Banknote,
} from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [carbonCalc, setCarbonCalc] = useState<CarbonCalcRow[]>([]);
  const [carbonDash, setCarbonDash] = useState<Record<string, string | number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchTreeRecords(), fetchCarbonCalc(), fetchCarbonDashboard()])
      .then(([all, cc, cd]) => {
        const normalPhone = user?.phone?.replace(/[^0-9]/g, "") || "";
        const mine = all.filter((t) => {
          const tid = String(t.planter_user_id || "").replace(/[^0-9]/g, "");
          const tmob = String(t.mobile_number || "").replace(/[^0-9]/g, "");
          return tid === normalPhone || tmob === normalPhone;
        });
        setTrees(mine);
        setCarbonCalc(cc);
        setCarbonDash(cd);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  const carbonMap = useMemo(() => {
    const m = new Map<string, CarbonCalcRow>();
    carbonCalc.forEach(c => m.set(c.tree_id, c));
    return m;
  }, [carbonCalc]);

  // Dashboard metrics from Carbon_Dashboard sheet
  const cVal = (key: string) => Number(carbonDash[key]) || 0;
  const totalTreesPlanted = cVal("total_trees_planted") || trees.length;
  const treesAlive = cVal("alive_trees");
  const survivalRate = cVal("survival_rate");
  const estAnnualCO2Kg = cVal("estimated_annual_co2_kg");
  const estAnnualCO2Tons = cVal("estimated_annual_co2_t");
  const verifiedCO2Tons = cVal("verified_estimated_co2_t");
  const riskAdjustedCO2Tons = cVal("risk_adjusted_co2_t");
  const estCarbonValueBDT = cVal("estimated_value_bdt");

  const followupPending = trees.filter((t) => t.status === "followup_due").length;
  const totalPoints = trees.reduce((sum, t) => sum + (Number(t.points_earned) || POINTS_CONFIG.plantation_submission), 0);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28">
      {/* Welcome */}
      <div className="mb-6">
        <h2 className="text-xl font-bold text-foreground">Welcome, {user?.name}!</h2>
        <p className="text-sm text-muted-foreground">Your tree plantation & carbon overview</p>
      </div>

      {/* Carbon Dashboard Cards */}
      <h3 className="section-header">Carbon Overview</h3>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="stat-card">
          <TreePine className="w-6 h-6 text-primary mb-2" />
          <p className="stat-value">{totalTreesPlanted}</p>
          <p className="stat-label">Total Trees Planted</p>
        </div>
        <div className="stat-card">
          <CheckCircle2 className="w-6 h-6 text-success mb-2" />
          <p className="stat-value">{treesAlive}</p>
          <p className="stat-label">Trees Alive</p>
        </div>
        <div className="stat-card">
          <TrendingUp className="w-6 h-6 text-primary mb-2" />
          <p className="stat-value">{survivalRate.toFixed(2)}%</p>
          <p className="stat-label">Survival Rate</p>
        </div>
        <div className="stat-card">
          <Leaf className="w-6 h-6 text-success mb-2" />
          <p className="stat-value">{estAnnualCO2Kg.toLocaleString()}</p>
          <p className="stat-label">Est. CO₂ (kg/yr)</p>
        </div>
        <div className="stat-card">
          <Leaf className="w-6 h-6 text-accent mb-2" />
          <p className="stat-value">{estAnnualCO2Tons.toFixed(2)}</p>
          <p className="stat-label">Est. CO₂ (tons/yr)</p>
        </div>
        <div className="stat-card">
          <ShieldCheck className="w-6 h-6 text-success mb-2" />
          <p className="stat-value">{verifiedCO2Tons.toFixed(2)}</p>
          <p className="stat-label">Verified CO₂ (tons)</p>
        </div>
        <div className="stat-card">
          <AlertTriangle className="w-6 h-6 text-warning mb-2" />
          <p className="stat-value">{riskAdjustedCO2Tons.toFixed(2)}</p>
          <p className="stat-label">Risk Adj. CO₂ (tons)</p>
        </div>
        <div className="stat-card bg-primary/5 border-primary/20">
          <Banknote className="w-6 h-6 text-primary mb-2" />
          <p className="stat-value">৳{estCarbonValueBDT.toLocaleString()}</p>
          <p className="stat-label">Carbon Value (BDT)</p>
        </div>
      </div>

      {/* Points & Follow-ups */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="stat-card">
          <Clock className="w-6 h-6 text-warning mb-2" />
          <p className="stat-value">{followupPending}</p>
          <p className="stat-label">Follow-ups Due</p>
        </div>
        <div className="stat-card">
          <Award className="w-6 h-6 text-accent mb-2" />
          <p className="stat-value">{totalPoints}</p>
          <p className="stat-label">Points Earned</p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <Link to="/plant" className="flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-primary/5 transition-colors">
          <Plus className="w-7 h-7 text-primary" />
          <span className="text-sm font-semibold text-foreground">Add New Tree</span>
        </Link>
        <Link to="/followup" className="flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-warning/5 transition-colors relative">
          <RefreshCw className="w-7 h-7 text-warning" />
          <span className="text-sm font-semibold text-foreground">6-Month Update</span>
          {followupPending > 0 && (
            <span className="absolute top-2 right-2 bg-warning text-warning-foreground text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
              {followupPending}
            </span>
          )}
        </Link>
        <Link to="/points" className="flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-accent/5 transition-colors">
          <Award className="w-7 h-7 text-accent" />
          <span className="text-sm font-semibold text-foreground">My Points</span>
        </Link>
        <Link to="/profile" className="flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-muted transition-colors">
          <UserCircle className="w-7 h-7 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">My Profile</span>
        </Link>
      </div>

      {/* My Trees with Carbon Data */}
      <h3 className="section-header">My Trees</h3>
      {trees.length === 0 ? (
        <div className="text-center py-8">
          <TreePine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No trees planted yet.</p>
          <Link to="/plant" className="text-primary font-semibold text-sm mt-2 inline-block">Plant your first tree →</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {trees.slice(0, 10).map((tree, i) => {
            const cc = carbonMap.get(tree.record_id);
            return (
              <div key={tree.record_id || i} className="field-card">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold text-foreground">{tree.tree_species || tree.local_tree_name || "Tree"}</p>
                    <p className="text-xs text-muted-foreground">{(tree as any).specific_area || tree.village_or_area}, {(tree as any).gen_area || tree.district}</p>
                  </div>
                  <TreeStatusBadge status={tree.status || "new"} />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>📅 {tree.plantation_date || tree.submission_date}</span>
                  {cc && (
                    <>
                      <span className={cc.survival_status?.toLowerCase() === "alive" ? "text-success font-medium" : "text-destructive font-medium"}>
                        {cc.survival_status || "—"}
                      </span>
                      <span>🏥 {cc.health_status || "—"}</span>
                      <span>✅ {cc.verification_status || "—"}</span>
                      <span className="font-medium text-success">🌿 {Number(cc.estimated_annual_co2_kg).toFixed(1)} kg CO₂/yr</span>
                    </>
                  )}
                  {!cc && tree.points_earned && <span>⭐ {tree.points_earned} pts</span>}
                </div>
                {tree.followup_due_date && (
                  <div className="mt-2 flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-warning/10 to-accent/10 border border-warning/15 shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-warning/20 flex items-center justify-center">
                        <Clock size={14} className="text-warning" />
                      </div>
                      <div>
                        <span className="text-[11px] text-muted-foreground block leading-tight">Next update</span>
                        <span className="text-xs font-bold text-foreground">{new Date(tree.followup_due_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" })}</span>
                      </div>
                    </div>
                    <Link to="/followup" className="text-xs font-semibold text-primary-foreground bg-primary hover:bg-primary/90 px-3 py-1.5 rounded-lg transition-colors">
                      Update
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
