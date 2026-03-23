import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { fetchTreeRecords } from "@/services/api";
import { POINTS_CONFIG, REDEMPTION_CONFIG } from "@/config/app";
import { TreeSubmission } from "@/types/tree";
import { UserCircle, TreePine, CheckCircle2, Award, Coins, MapPin, Phone, Building2 } from "lucide-react";

export default function ProfilePage() {
  const { user } = useAuth();
  const [trees, setTrees] = useState<TreeSubmission[]>([]);

  useEffect(() => {
    const normalPhone = user?.phone?.replace(/[^0-9]/g, "") || "";
    fetchTreeRecords().then(all => {
      setTrees(all.filter(t => {
        const tid = String(t.planter_user_id || "").replace(/[^0-9]/g, "");
        const tmob = String(t.mobile_number || "").replace(/[^0-9]/g, "");
        return tid === normalPhone || tmob === normalPhone;
      }));
    }).catch(console.error);
  }, [user]);

  const totalTrees = trees.length;
  const verifiedTrees = trees.filter(t => t.status === "verified" || t.status === "rewarded").length;
  const totalPoints = trees.reduce((sum, t) => sum + (Number(t.points_earned) || POINTS_CONFIG.plantation_submission), 0);

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28">
      {/* Profile header */}
      <div className="text-center mb-6">
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
          <UserCircle className="w-12 h-12 text-primary" />
        </div>
        <h2 className="text-xl font-bold text-foreground">{user?.name}</h2>
        <p className="text-sm text-muted-foreground capitalize">{user?.role || "Tree Planter"}</p>
      </div>

      {/* Contact info */}
      <div className="field-card mb-4 space-y-3">
        <div className="flex items-center gap-3">
          <Phone size={16} className="text-muted-foreground" />
          <span className="text-sm">{user?.phone}</span>
        </div>
        {user?.district && (
          <div className="flex items-center gap-3">
            <MapPin size={16} className="text-muted-foreground" />
            <span className="text-sm">{user.upazila ? `${user.upazila}, ` : ""}{user.district}</span>
          </div>
        )}
        {user?.organization && (
          <div className="flex items-center gap-3">
            <Building2 size={16} className="text-muted-foreground" />
            <span className="text-sm">{user.organization}</span>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="stat-card text-center">
          <TreePine className="w-6 h-6 text-primary mx-auto mb-1" />
          <p className="stat-value">{totalTrees}</p>
          <p className="stat-label">Trees Submitted</p>
        </div>
        <div className="stat-card text-center">
          <CheckCircle2 className="w-6 h-6 text-success mx-auto mb-1" />
          <p className="stat-value">{verifiedTrees}</p>
          <p className="stat-label">Verified Trees</p>
        </div>
        <div className="stat-card text-center">
          <Award className="w-6 h-6 text-accent mx-auto mb-1" />
          <p className="stat-value">{totalPoints}</p>
          <p className="stat-label">Points Earned</p>
        </div>
        <div className="stat-card text-center">
          <Coins className="w-6 h-6 text-primary mx-auto mb-1" />
          <p className="stat-value">৳{(totalPoints * REDEMPTION_CONFIG.points_to_bdt_rate).toLocaleString()}</p>
          <p className="stat-label">Total Value</p>
        </div>
      </div>
    </div>
  );
}
