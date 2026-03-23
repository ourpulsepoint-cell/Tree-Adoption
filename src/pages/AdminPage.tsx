import { useEffect, useState } from "react";
import { fetchTreeRecords, fetchRedemptions, adminUpdateRedemption, fetchUsers, adminUpdateUser } from "@/services/api";
import { TreeSubmission } from "@/types/tree";
import { POINTS_CONFIG, REDEMPTION_CONFIG } from "@/config/app";
import { estimateCarbonKg, formatCarbon } from "@/utils/carbon";
import TreeStatusBadge from "@/components/TreeStatusBadge";
import { ALL_POPUP_FIELDS, DEFAULT_POPUP_FIELD_KEYS, savePopupFields } from "@/components/map/TreePopup";
import { OverlayLayer, getOverlayLayers, saveOverlayLayers } from "@/utils/mapLayers";
import {
  Users, TreePine, Clock, CheckCircle2, Award, Coins, Leaf, Loader2,
  Search, Filter, Download, AlertTriangle, Settings, Save, Layers, Plus, Trash2, Globe,
  UserCheck, UserX, Shield,
} from "lucide-react";
import { toast } from "sonner";

export default function AdminPage() {
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"overview" | "trees" | "users" | "redemptions" | "settings">("overview");
  const [userFilter, setUserFilter] = useState<"all" | "pending" | "approved">("pending");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Popup field settings
  const [popupFields, setPopupFields] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("popup_visible_fields");
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return DEFAULT_POPUP_FIELD_KEYS;
  });

  useEffect(() => {
    Promise.all([fetchTreeRecords(), fetchRedemptions(), fetchUsers()])
      .then(([t, r, u]) => { setTrees(t); setRedemptions(r); setUsers(u); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const totalUsers = new Set(trees.map(t => t.planter_user_id || t.mobile_number)).size;
  const totalTrees = trees.length;
  const followupDue = trees.filter(t => t.status === "followup_due").length;
  const followupSubmitted = trees.filter(t => t.status === "followup_submitted" || t.status === "ai_reviewed").length;
  const verified = trees.filter(t => t.status === "verified" || t.status === "rewarded").length;
  const totalPoints = trees.reduce((s, t) => s + (Number(t.points_earned) || POINTS_CONFIG.plantation_submission), 0);
  const totalCarbon = trees.reduce((s, t) => {
    const months = t.plantation_date ? Math.max(0, (Date.now() - new Date(t.plantation_date).getTime()) / (1000 * 60 * 60 * 24 * 30)) : 6;
    return s + estimateCarbonKg(t.tree_species, months, t.status !== "dead" as any);
  }, 0);
  const pendingRedemptions = redemptions.filter((r: any) => r.redemption_status === "pending");
  const totalPaid = redemptions.filter((r: any) => r.redemption_status === "paid").reduce((s: number, r: any) => s + Number(r.cash_value || 0), 0);
  const pendingUsers = users.filter(u => String(u.approved).toLowerCase() !== "yes");

  const filteredTrees = trees.filter(t =>
    !search || [t.tree_species, (t as any).gen_area, t.planter_name, (t as any).specific_area, t.status]
      .some(v => v?.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredUsers = users.filter(u => {
    const isApproved = String(u.approved).toLowerCase() === "yes";
    if (userFilter === "pending") return !isApproved;
    if (userFilter === "approved") return isApproved;
    return true;
  });

  const handleRedemptionAction = async (requestId: string, status: string) => {
    const res = await adminUpdateRedemption(requestId, status, "");
    if (res.success) {
      toast.success(`Redemption ${status}`);
      setRedemptions(prev => prev.map((r: any) => r.request_id === requestId ? { ...r, redemption_status: status } : r));
    }
  };

  const handleUserAction = async (phone: string, action: "approve" | "reject") => {
    setActionLoading(phone);
    try {
      const updates = action === "approve"
        ? { approved: "Yes" }
        : { approved: "Rejected" };
      const res = await adminUpdateUser(String(phone), updates);
      if (res.success) {
        toast.success(action === "approve" ? "User approved!" : "User rejected");
        setUsers(prev => prev.map(u =>
          String(u.phone) === String(phone) ? { ...u, ...updates } : u
        ));
      } else {
        toast.error("Failed to update user");
      }
    } catch {
      toast.error("Network error");
    }
    setActionLoading(null);
  };

  const togglePopupField = (key: string) => {
    setPopupFields(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSavePopupSettings = () => {
    savePopupFields(popupFields);
    toast.success("Popup settings saved!");
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-28">
      <h2 className="section-header">Admin Dashboard</h2>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        {(["overview", "trees", "users", "redemptions", "settings"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap relative ${tab === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {t === "settings" ? "⚙ Settings" : t === "users" ? "👥 Users" : t.charAt(0).toUpperCase() + t.slice(1)}
            {t === "users" && pendingUsers.length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                {pendingUsers.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="stat-card"><Users className="w-5 h-5 text-primary mb-1" /><p className="stat-value">{totalUsers}</p><p className="stat-label">Users</p></div>
            <div className="stat-card"><TreePine className="w-5 h-5 text-primary mb-1" /><p className="stat-value">{totalTrees}</p><p className="stat-label">Trees</p></div>
            <div className="stat-card"><Clock className="w-5 h-5 text-warning mb-1" /><p className="stat-value">{followupDue}</p><p className="stat-label">Follow-up Due</p></div>
            <div className="stat-card"><CheckCircle2 className="w-5 h-5 text-success mb-1" /><p className="stat-value">{verified}</p><p className="stat-label">Verified</p></div>
            <div className="stat-card"><Award className="w-5 h-5 text-accent mb-1" /><p className="stat-value">{totalPoints}</p><p className="stat-label">Points Issued</p></div>
            <div className="stat-card"><Coins className="w-5 h-5 text-primary mb-1" /><p className="stat-value">৳{totalPaid.toLocaleString()}</p><p className="stat-label">Total Paid</p></div>
            <div className="stat-card"><Leaf className="w-5 h-5 text-success mb-1" /><p className="stat-value">{formatCarbon(totalCarbon)}</p><p className="stat-label">CO₂ Captured</p></div>
            <div className="stat-card"><AlertTriangle className="w-5 h-5 text-warning mb-1" /><p className="stat-value">{pendingRedemptions.length}</p><p className="stat-label">Pending Payouts</p></div>
          </div>

          {/* Pending Users Alert */}
          {pendingUsers.length > 0 && (
            <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 mb-4 flex items-center gap-3">
              <UserCheck className="w-6 h-6 text-warning shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">{pendingUsers.length} pending user registration{pendingUsers.length > 1 ? "s" : ""}</p>
                <p className="text-xs text-muted-foreground">Go to Users tab to approve or reject.</p>
              </div>
              <button onClick={() => setTab("users")} className="text-xs px-3 py-1.5 rounded-lg bg-warning text-warning-foreground font-medium">
                Review
              </button>
            </div>
          )}
        </>
      )}

      {tab === "trees" && (
        <>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input className="input-field pl-10" placeholder="Search by species, area, name..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="space-y-2">
            {filteredTrees.slice(0, 50).map((t, i) => (
              <div key={t.record_id || i} className="field-card">
                <div className="flex items-start justify-between mb-1">
                  <div>
                    <p className="font-semibold text-sm">{t.tree_species || "Tree"} — {t.planter_name}</p>
                    <p className="text-xs text-muted-foreground">{(t as any).specific_area || t.village_or_area}, {(t as any).gen_area || t.district} · {t.plantation_date}</p>
                  </div>
                  <TreeStatusBadge status={t.status || "new"} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === "users" && (
        <>
          {/* Filter buttons */}
          <div className="flex gap-2 mb-4">
            {(["pending", "approved", "all"] as const).map(f => (
              <button key={f} onClick={() => setUserFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${userFilter === f ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {f === "pending" ? `Pending (${users.filter(u => String(u.approved).toLowerCase() !== "yes").length})` :
                 f === "approved" ? `Approved (${users.filter(u => String(u.approved).toLowerCase() === "yes").length})` :
                 `All (${users.length})`}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredUsers.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No {userFilter} users found.</p>
            ) : (
              filteredUsers.map((u, i) => {
                const isApproved = String(u.approved).toLowerCase() === "yes";
                const isRejected = String(u.approved).toLowerCase() === "rejected";
                return (
                  <div key={i} className="field-card">
                    <div className="flex items-start justify-between mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-foreground">{u.name || "Unknown"}</p>
                        <p className="text-xs text-muted-foreground">{u.phone}</p>
                        <p className="text-xs text-muted-foreground">
                          {[u.district, u.upazila, u.organization].filter(Boolean).join(" · ") || "No location info"}
                        </p>
                        {u.role && <p className="text-xs text-muted-foreground mt-0.5">Role: <span className="font-medium">{u.role}</span></p>}
                      </div>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        isApproved ? "bg-success/15 text-success" :
                        isRejected ? "bg-destructive/15 text-destructive" :
                        "bg-warning/15 text-warning"
                      }`}>
                        {isApproved ? "Approved" : isRejected ? "Rejected" : "Pending"}
                      </span>
                    </div>
                    {!isApproved && (
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={() => handleUserAction(u.phone, "approve")}
                          disabled={actionLoading === String(u.phone)}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-success text-success-foreground font-medium disabled:opacity-50"
                        >
                          {actionLoading === String(u.phone) ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserCheck className="w-3 h-3" />}
                          Approve
                        </button>
                        <button
                          onClick={() => handleUserAction(u.phone, "reject")}
                          disabled={actionLoading === String(u.phone)}
                          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground font-medium disabled:opacity-50"
                        >
                          <UserX className="w-3 h-3" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {tab === "redemptions" && (
        <div className="space-y-3">
          {redemptions.length === 0 ? <p className="text-muted-foreground text-center py-8">No redemption requests.</p> : (
            redemptions.map((r: any, i: number) => (
              <div key={i} className="field-card">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold text-sm">{r.bkash_account_name} — {r.bkash_number}</p>
                    <p className="text-xs text-muted-foreground">{r.points_requested} pts = ৳{r.cash_value}</p>
                    <p className="text-xs text-muted-foreground">{r.request_date?.split("T")[0]}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    r.redemption_status === "paid" ? "bg-success/15 text-success" :
                    r.redemption_status === "pending" ? "bg-warning/15 text-warning" :
                    "bg-destructive/15 text-destructive"
                  }`}>{r.redemption_status}</span>
                </div>
                {r.redemption_status === "pending" && (
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => handleRedemptionAction(r.request_id, "approved")} className="text-xs px-3 py-1.5 rounded-lg bg-success text-success-foreground font-medium">Approve</button>
                    <button onClick={() => handleRedemptionAction(r.request_id, "rejected")} className="text-xs px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground font-medium">Reject</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "settings" && (
        <div className="space-y-6">
          {/* Popup Field Settings */}
          <div className="field-card">
            <div className="flex items-center gap-2 mb-3">
              <Settings className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-foreground">Map Popup Fields</h3>
            </div>
            <p className="text-xs text-muted-foreground mb-4">Choose which fields appear in the map marker popup.</p>

            <div className="space-y-2 mb-4">
              {[{ key: "status", label: "Status Badge" }, { key: "photo", label: "Photo Thumbnail" }].map(item => (
                <label key={item.key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                  <input type="checkbox" checked={popupFields.includes(item.key)} onChange={() => togglePopupField(item.key)}
                    className="w-4 h-4 rounded border-border text-primary accent-primary" />
                  <span className="text-sm font-medium text-foreground">{item.label}</span>
                </label>
              ))}
              {ALL_POPUP_FIELDS.map(field => (
                <label key={field.key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                  <input type="checkbox" checked={popupFields.includes(field.key)} onChange={() => togglePopupField(field.key)}
                    className="w-4 h-4 rounded border-border text-primary accent-primary" />
                  <span className="text-muted-foreground shrink-0">{field.icon}</span>
                  <span className="text-sm font-medium text-foreground">{field.label}</span>
                </label>
              ))}
            </div>

            <button onClick={handleSavePopupSettings}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm">
              <Save className="w-4 h-4" /> Save Popup Settings
            </button>
          </div>

          {/* Overlay Layers Settings */}
          <OverlayLayerManager />
        </div>
      )}
    </div>
  );
}

function OverlayLayerManager() {
  const [layers, setLayers] = useState<OverlayLayer[]>(getOverlayLayers);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newType, setNewType] = useState<"geojson" | "wmts">("geojson");

  const addLayer = () => {
    const trimUrl = newUrl.trim();
    const trimName = newName.trim();
    if (!trimUrl) { toast.error("Please enter a URL"); return; }
    if (!trimName) { toast.error("Please enter a layer name"); return; }
    const layer: OverlayLayer = {
      id: `custom_${Date.now()}`,
      name: trimName,
      url: trimUrl,
      type: newType,
      visible: true,
    };
    const updated = [...layers, layer];
    setLayers(updated);
    saveOverlayLayers(updated);
    setNewName("");
    setNewUrl("");
    toast.success("Layer added!");
  };

  const removeLayer = (id: string) => {
    const updated = layers.filter(l => l.id !== id);
    setLayers(updated);
    saveOverlayLayers(updated);
    toast.success("Layer removed");
  };

  const toggleVisibility = (id: string) => {
    const updated = layers.map(l => l.id === id ? { ...l, visible: !l.visible } : l);
    setLayers(updated);
    saveOverlayLayers(updated);
  };

  return (
    <div className="field-card">
      <div className="flex items-center gap-2 mb-3">
        <Layers className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-foreground">Map Overlay Layers</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">Add GeoJSON or WMTS layer URLs to overlay on the map.</p>

      {layers.length > 0 && (
        <div className="space-y-2 mb-4">
          {layers.map(l => (
            <div key={l.id} className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/50 border border-border">
              <input type="checkbox" checked={l.visible} onChange={() => toggleVisibility(l.id)}
                className="w-4 h-4 rounded accent-primary shrink-0" />
              <Globe className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{l.name}</p>
                <p className="text-[11px] text-muted-foreground truncate">{l.type.toUpperCase()} · {l.url}</p>
              </div>
              <button onClick={() => removeLayer(l.id)}
                className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 p-3 rounded-lg border border-dashed border-border bg-muted/30">
        <p className="text-xs font-semibold text-foreground">Add New Layer</p>
        <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Layer name"
          className="input-field text-sm" />
        <input value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="https://example.com/layer.geojson"
          className="input-field text-sm" />
        <div className="flex gap-2">
          <button onClick={() => setNewType("geojson")}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${newType === "geojson" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            GeoJSON
          </button>
          <button onClick={() => setNewType("wmts")}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${newType === "wmts" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            WMTS
          </button>
        </div>
        <button onClick={addLayer}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm">
          <Plus className="w-4 h-4" /> Add Layer
        </button>
      </div>
    </div>
  );
}
