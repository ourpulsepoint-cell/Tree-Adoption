import { useState } from "react";
import { TreeSubmission, TreeFollowup } from "@/types/tree";
import TreeStatusBadge from "@/components/TreeStatusBadge";
import { ExternalLink, TreePine, MapPin, Calendar, Heart, Ruler, Shield, Droplets, Eye, ImageOff, X, Maximize2, TrendingUp, Clock } from "lucide-react";

export const ALL_POPUP_FIELDS = [
  { key: "tree_species", label: "Species", icon: <TreePine className="w-3.5 h-3.5" /> },
  { key: "location", label: "Location", icon: <MapPin className="w-3.5 h-3.5" /> },
  { key: "plantation_date", label: "Planted", icon: <Calendar className="w-3.5 h-3.5" /> },
  { key: "health_condition_at_planting", label: "Health", icon: <Heart className="w-3.5 h-3.5" /> },
  { key: "initial_height_inch", label: "Height", icon: <Ruler className="w-3.5 h-3.5" /> },
  { key: "protection_status", label: "Protection", icon: <Shield className="w-3.5 h-3.5" /> },
  { key: "watering_status", label: "Watering", icon: <Droplets className="w-3.5 h-3.5" /> },
  { key: "ownership_type", label: "Ownership", icon: <MapPin className="w-3.5 h-3.5" /> },
  { key: "plantation_location_type", label: "Location Type", icon: <MapPin className="w-3.5 h-3.5" /> },
  { key: "observations", label: "Notes", icon: <Eye className="w-3.5 h-3.5" /> },
];

export const DEFAULT_POPUP_FIELD_KEYS = [
  "tree_species", "location", "plantation_date",
  "health_condition_at_planting", "status", "photo",
];

function getPopupFields(): string[] {
  try {
    const saved = localStorage.getItem("popup_visible_fields");
    if (saved) return JSON.parse(saved);
  } catch {}
  return DEFAULT_POPUP_FIELD_KEYS;
}

export function savePopupFields(fields: string[]) {
  localStorage.setItem("popup_visible_fields", JSON.stringify(fields));
}

/** Extract Google Drive file ID from various URL formats */
function extractDriveFileId(url: string): string {
  if (!url) return "";
  const m1 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  const m2 = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  const m3 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  if (m2) return m2[1];
  if (m3) return m3[1];
  return "";
}

/** Convert Google Drive URL to an embeddable thumbnail URL */
function toEmbeddableUrl(url: string, size = 400): string {
  if (!url) return "";
  const fileId = extractDriveFileId(url);
  if (fileId) return `https://lh3.googleusercontent.com/d/${fileId}=w${size}`;
  return url;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return dateStr;
  }
}

interface Props {
  tree: TreeSubmission & { lat: number; lng: number };
  index: number;
  followups?: TreeFollowup[];
}

export default function TreePopup({ tree, index, followups = [] }: Props) {
  const [showLightbox, setShowLightbox] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState("");
  const [imgError, setImgError] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "growth">("info");
  const visibleFields = getPopupFields();
  const title = tree.tree_species || tree.local_tree_name || `Tree #${index + 1}`;

  // Sort followups by date (newest first)
  const sortedFollowups = [...followups].sort((a, b) => {
    const da = new Date(a.followup_submission_date || "").getTime() || 0;
    const db = new Date(b.followup_submission_date || "").getTime() || 0;
    return db - da;
  });

  const latestFollowup = sortedFollowups[0];

  const getValue = (field: string): string | null => {
    switch (field) {
      case "location":
        return [tree.specific_area || tree.village_or_area, tree.gen_area || tree.district]
          .filter(Boolean).join(", ") || null;
      case "photo":
      case "status":
        return null;
      case "initial_height_inch": {
        const v = (tree[field] as string);
        return v ? `${v} inches` : null;
      }
      default:
        return (tree[field] as string) || null;
    }
  };

  const rawPhotoUrl = (tree as any).reference_photo || tree.reference_photo_at_planting || "";
  const thumbUrl = toEmbeddableUrl(rawPhotoUrl, 400);
  const fullUrl = toEmbeddableUrl(rawPhotoUrl, 1200);

  const openLightbox = (url: string) => {
    setLightboxUrl(url);
    setShowLightbox(true);
  };

  const handleOpenMaps = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `https://www.google.com/maps?q=${tree.lat},${tree.lng}&z=18&layer=c`;
    const w = window.open(url, "_blank");
    if (!w) {
      navigator.clipboard?.writeText(`${tree.lat}, ${tree.lng}`);
      alert(`Coordinates copied: ${tree.lat}, ${tree.lng}\nPaste in Google Maps to view.`);
    }
  };

  const fieldMeta = Object.fromEntries(ALL_POPUP_FIELDS.map(f => [f.key, f]));

  return (
    <>
      <div className="min-w-[260px] max-w-[340px] font-sans">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <TreePine className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-foreground truncate leading-tight">{title}</h3>
              {tree.planter_name && (
                <p className="text-[11px] text-muted-foreground truncate">by {tree.planter_name}</p>
              )}
            </div>
          </div>
          {visibleFields.includes("status") && <TreeStatusBadge status={tree.status || "new"} />}
        </div>

        {/* Tabs - only show if there are followups */}
        {sortedFollowups.length > 0 && (
          <div className="flex gap-1 mb-2 border-b border-border">
            <button
              onClick={() => setActiveTab("info")}
              className={`px-3 py-1.5 text-xs font-medium border-b-2 transition-colors ${
                activeTab === "info"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Tree Info
            </button>
            <button
              onClick={() => setActiveTab("growth")}
              className={`px-3 py-1.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1 ${
                activeTab === "growth"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              Growth ({sortedFollowups.length})
            </button>
          </div>
        )}

        {/* Info Tab */}
        {activeTab === "info" && (
          <>
            {/* Latest status from followup */}
            {latestFollowup && (
              <div className="mb-2 p-2 rounded-lg bg-accent/50 border border-border">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">Latest Update</p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  {latestFollowup.survival_status && (
                    <span className={`font-medium ${
                      latestFollowup.survival_status.toLowerCase() === "alive" ? "text-green-600" :
                      latestFollowup.survival_status.toLowerCase() === "dead" ? "text-destructive" : "text-yellow-600"
                    }`}>
                      {latestFollowup.survival_status}
                    </span>
                  )}
                  {latestFollowup.current_health_status && (
                    <span className="text-foreground">Health: {latestFollowup.current_health_status}</span>
                  )}
                  {latestFollowup.current_tree_height && (
                    <span className="text-foreground">{latestFollowup.current_tree_height} inches</span>
                  )}
                </div>
              </div>
            )}

            {/* Photo thumbnail */}
            {visibleFields.includes("photo") && rawPhotoUrl && !imgError && (
              <button
                type="button"
                onClick={() => openLightbox(fullUrl)}
                className="block w-full mb-2 group cursor-pointer border-0 bg-transparent p-0 relative"
              >
                <img
                  src={thumbUrl}
                  alt={title}
                  className="w-full h-28 object-cover rounded-lg border border-border shadow-sm group-hover:shadow-md transition-shadow"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                />
                <div className="absolute top-1.5 right-1.5 bg-foreground/60 rounded-md p-1">
                  <Maximize2 className="w-3 h-3 text-white" />
                </div>
              </button>
            )}

            {visibleFields.includes("photo") && rawPhotoUrl && imgError && (
              <div className="flex items-center justify-center w-full h-20 rounded-lg border border-border bg-muted mb-2">
                <div className="text-center">
                  <ImageOff className="w-5 h-5 text-muted-foreground mx-auto mb-1" />
                  <span className="text-[10px] text-muted-foreground">Photo unavailable</span>
                </div>
              </div>
            )}

            {/* Field rows */}
            <div className="space-y-1.5 mb-2.5">
              {visibleFields.map(field => {
                if (field === "photo" || field === "status") return null;
                const value = getValue(field);
                if (!value) return null;
                const meta = fieldMeta[field];
                return (
                  <div key={field} className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground shrink-0">{meta?.icon || <MapPin className="w-3.5 h-3.5" />}</span>
                    <span className="text-muted-foreground shrink-0">{meta?.label || field}:</span>
                    <span className="text-foreground font-medium truncate">{value}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Growth Tab */}
        {activeTab === "growth" && (
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            {sortedFollowups.map((fu, idx) => {
              const fuPhotoUrl = fu.followup_photo || "";
              const fuThumb = toEmbeddableUrl(fuPhotoUrl, 400);
              const fuFull = toEmbeddableUrl(fuPhotoUrl, 1200);
              return (
                <div key={fu.followup_record_id || idx} className="p-2 rounded-lg border border-border bg-card">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>{formatDate(fu.followup_submission_date)}</span>
                    </div>
                    {fu.survival_status && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        fu.survival_status.toLowerCase() === "alive"
                          ? "bg-green-100 text-green-700"
                          : fu.survival_status.toLowerCase() === "dead"
                          ? "bg-red-100 text-red-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}>
                        {fu.survival_status}
                      </span>
                    )}
                  </div>

                  {/* Followup photo */}
                  {fuPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => openLightbox(fuFull)}
                      className="block w-full mb-1.5 group cursor-pointer border-0 bg-transparent p-0 relative"
                    >
                      <img
                        src={fuThumb}
                        alt={`Follow-up ${idx + 1}`}
                        className="w-full h-24 object-cover rounded-md border border-border group-hover:shadow-md transition-shadow"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute top-1 right-1 bg-foreground/60 rounded-md p-0.5">
                        <Maximize2 className="w-2.5 h-2.5 text-white" />
                      </div>
                    </button>
                  )}

                  {/* Followup details */}
                  <div className="space-y-1 text-xs">
                    {fu.current_health_status && (
                      <div className="flex items-center gap-2">
                        <Heart className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Health:</span>
                        <span className="text-foreground font-medium">{fu.current_health_status}</span>
                      </div>
                    )}
                    {fu.current_tree_height && (
                      <div className="flex items-center gap-2">
                        <Ruler className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Height:</span>
                        <span className="text-foreground font-medium">{fu.current_tree_height} inches</span>
                      </div>
                    )}
                    {fu.watering_maintained && (
                      <div className="flex items-center gap-2">
                        <Droplets className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Watering:</span>
                        <span className="text-foreground font-medium">{fu.watering_maintained}</span>
                      </div>
                    )}
                    {fu.disease_or_damage_note && (
                      <div className="flex items-center gap-2">
                        <Eye className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Notes:</span>
                        <span className="text-foreground font-medium truncate">{fu.disease_or_damage_note}</span>
                      </div>
                    )}
                    {fu.user_comment && (
                      <p className="text-muted-foreground italic text-[11px] mt-1">"{fu.user_comment}"</p>
                    )}
                  </div>
                </div>
              );
            })}

            {sortedFollowups.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No follow-up updates yet.</p>
            )}
          </div>
        )}

        {/* Google Maps button */}
        <button
          type="button"
          onClick={handleOpenMaps}
          className="flex items-center justify-center gap-1.5 w-full py-1.5 px-3 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors border border-primary/20 cursor-pointer mt-2"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open in Google Maps
        </button>
      </div>

      {/* Fullscreen lightbox */}
      {showLightbox && (
        <div
          className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setShowLightbox(false)}
        >
          <button
            onClick={() => setShowLightbox(false)}
            className="absolute top-4 right-4 bg-white/20 hover:bg-white/30 rounded-full p-2 transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>
          <img
            src={lightboxUrl}
            alt={title}
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
