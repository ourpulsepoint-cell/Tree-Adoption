import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchTreeRecords, submitRedemptionRequest, fetchRedemptions } from "@/services/api";
import { POINTS_CONFIG, REDEMPTION_CONFIG } from "@/config/app";
import { TreeSubmission, RedemptionRequest } from "@/types/tree";
import { Award, Coins, Send, Loader2, CheckCircle2, AlertCircle, History } from "lucide-react";

export default function PointsPage() {
  const { user } = useAuth();
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRedeem, setShowRedeem] = useState(false);
  const [bkashNumber, setBkashNumber] = useState(user?.phone || "");
  const [bkashName, setBkashName] = useState(user?.name || "");
  const [redeemPoints, setRedeemPoints] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetchTreeRecords(),
      fetchRedemptions(),
    ]).then(([allTrees, allRedemptions]) => {
      setTrees(allTrees.filter(t => t.planter_user_id === user?.phone || t.mobile_number === user?.phone));
      setRedemptions(allRedemptions.filter((r: any) => r.user_id === user?.phone));
    }).catch(console.error).finally(() => setLoading(false));
  }, [user]);

  const totalPoints = trees.reduce((sum, t) => sum + (Number(t.points_earned) || POINTS_CONFIG.plantation_submission), 0);
  const redeemedPoints = redemptions.filter((r: any) => r.redemption_status === "paid").reduce((sum: number, r: any) => sum + Number(r.points_requested || 0), 0);
  const pendingPoints = redemptions.filter((r: any) => r.redemption_status === "pending").reduce((sum: number, r: any) => sum + Number(r.points_requested || 0), 0);
  const availablePoints = totalPoints - redeemedPoints - pendingPoints;

  const handleRedeem = async () => {
    const pts = Number(redeemPoints);
    if (pts < REDEMPTION_CONFIG.min_points_threshold) {
      setResult({ success: false, message: `Minimum ${REDEMPTION_CONFIG.min_points_threshold} points required.` });
      return;
    }
    if (pts > availablePoints) {
      setResult({ success: false, message: "Insufficient points." });
      return;
    }
    setSubmitting(true);
    setResult(null);
    try {
      const res = await submitRedemptionRequest({
        request_id: crypto.randomUUID(),
        user_id: user?.phone || "",
        request_date: new Date().toISOString(),
        points_requested: String(pts),
        cash_value: String(pts * REDEMPTION_CONFIG.points_to_bdt_rate),
        bkash_number: bkashNumber,
        bkash_account_name: bkashName,
        redemption_status: "pending",
        admin_note: "",
      });
      setResult(res);
      if (res.success) { setShowRedeem(false); setRedeemPoints(""); }
    } catch {
      setResult({ success: false, message: "Failed to submit request." });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28">
      <h2 className="section-header">My Points & Rewards</h2>

      {result && (
        <div className={`mb-4 p-4 rounded-lg flex items-start gap-3 ${
          result.success ? "bg-success/10 text-success border border-success/30" : "bg-destructive/10 text-destructive border border-destructive/30"
        }`}>
          {result.success ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <p className="text-sm font-medium">{result.message}</p>
        </div>
      )}

      {/* Points summary */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="stat-card">
          <Award className="w-6 h-6 text-accent mb-2" />
          <p className="stat-value">{totalPoints}</p>
          <p className="stat-label">Total Earned</p>
        </div>
        <div className="stat-card">
          <Coins className="w-6 h-6 text-primary mb-2" />
          <p className="stat-value">{availablePoints}</p>
          <p className="stat-label">Available</p>
        </div>
      </div>

      <div className="stat-card mb-6 bg-primary/5 border-primary/20">
        <p className="stat-label">Available to Redeem</p>
        <p className="text-2xl font-bold text-primary">৳{(availablePoints * REDEMPTION_CONFIG.points_to_bdt_rate).toLocaleString()}</p>
        <p className="text-xs text-muted-foreground mt-1">Rate: 1 point = ৳{REDEMPTION_CONFIG.points_to_bdt_rate}</p>
      </div>

      {/* Redeem button */}
      {!showRedeem ? (
        <button onClick={() => setShowRedeem(true)}
          disabled={availablePoints < REDEMPTION_CONFIG.min_points_threshold}
          className="btn-submit flex items-center justify-center gap-2 mb-6">
          <Send size={18} /> Redeem Points via bKash
        </button>
      ) : (
        <div className="field-card mb-6 space-y-4">
          <h3 className="font-bold text-foreground">Redeem Points</h3>
          <div>
            <label className="block text-sm font-semibold mb-1">Points to Redeem</label>
            <input type="number" className="input-field" value={redeemPoints}
              onChange={e => setRedeemPoints(e.target.value)} placeholder={`Min ${REDEMPTION_CONFIG.min_points_threshold}`} />
            {redeemPoints && <p className="text-xs text-muted-foreground mt-1">= ৳{(Number(redeemPoints) * REDEMPTION_CONFIG.points_to_bdt_rate).toLocaleString()}</p>}
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">bKash Number</label>
            <input type="tel" className="input-field" value={bkashNumber} onChange={e => setBkashNumber(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">bKash Account Name</label>
            <input type="text" className="input-field" value={bkashName} onChange={e => setBkashName(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">⚠️ Final payment depends on program approval and verification.</p>
          <div className="flex gap-3">
            <button onClick={() => setShowRedeem(false)} className="flex-1 py-3 rounded-lg border text-foreground font-medium">Cancel</button>
            <button onClick={handleRedeem} disabled={submitting} className="btn-submit flex-1 flex items-center justify-center gap-2">
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Submit Request"}
            </button>
          </div>
        </div>
      )}

      {/* Points breakdown per tree */}
      <h3 className="font-bold text-foreground mb-3 flex items-center gap-2">
        <History size={18} /> Points History
      </h3>
      <div className="space-y-2">
        {trees.map((tree, i) => (
          <div key={tree.record_id || i} className="flex items-center justify-between p-3 rounded-lg border bg-card">
            <div>
              <p className="text-sm font-medium">{tree.tree_species || "Tree"}</p>
              <p className="text-xs text-muted-foreground">{tree.plantation_date}</p>
            </div>
            <span className="text-sm font-bold text-primary">+{Number(tree.points_earned) || POINTS_CONFIG.plantation_submission}</span>
          </div>
        ))}
      </div>

      {/* Redemption history */}
      {redemptions.length > 0 && (
        <>
          <h3 className="font-bold text-foreground mt-6 mb-3">Redemption History</h3>
          <div className="space-y-2">
            {redemptions.map((r: any, i: number) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                <div>
                  <p className="text-sm font-medium">৳{r.cash_value} ({r.points_requested} pts)</p>
                  <p className="text-xs text-muted-foreground">{r.request_date?.split("T")[0]}</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  r.redemption_status === "paid" ? "bg-success/15 text-success" :
                  r.redemption_status === "pending" ? "bg-warning/15 text-warning" :
                  r.redemption_status === "rejected" ? "bg-destructive/15 text-destructive" :
                  "bg-muted text-muted-foreground"
                }`}>{r.redemption_status}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
