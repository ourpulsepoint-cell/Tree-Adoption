import { TreeStatus } from "@/types/tree";

const STATUS_STYLES: Record<TreeStatus, { bg: string; text: string; label: string }> = {
  new: { bg: "bg-info/15", text: "text-info", label: "New" },
  followup_due: { bg: "bg-warning/15", text: "text-warning", label: "Follow-up Due" },
  followup_submitted: { bg: "bg-accent/15", text: "text-accent-foreground", label: "Follow-up Submitted" },
  ai_reviewed: { bg: "bg-secondary", text: "text-secondary-foreground", label: "AI Reviewed" },
  verified: { bg: "bg-success/15", text: "text-success", label: "Verified" },
  rewarded: { bg: "bg-primary/15", text: "text-primary", label: "Rewarded" },
};

export default function TreeStatusBadge({ status }: { status: TreeStatus }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.new;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}>
      {s.label}
    </span>
  );
}
