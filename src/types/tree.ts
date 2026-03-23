// ============================================================
// Type definitions for Tree Plantation Monitoring
// ============================================================

export type UserRole = "planter" | "admin" | "verifier";

export type TreeStatus =
  | "new"
  | "followup_due"
  | "followup_submitted"
  | "ai_reviewed"
  | "verified"
  | "rewarded";

export type SurvivalStatus = "alive" | "dead" | "damaged" | "missing";
export type HealthCondition = "excellent" | "good" | "fair" | "weak";
export type RedemptionStatus = "pending" | "approved" | "paid" | "rejected";
export type ReminderStatus = "scheduled" | "sent" | "viewed" | "completed";

export interface User {
  phone: string;
  name: string;
  status: string;
  role: UserRole;
  district?: string;
  upazila?: string;
  organization?: string;
}

export interface TreeSubmission {
  record_id: string;
  submission_date: string;
  planter_user_id: string;
  planter_name: string;
  mobile_number: string;
  district: string;
  upazila: string;
  union_or_ward: string;
  village_or_area: string;
  latitude: string;
  longitude: string;
  planting_location_type: string;
  tree_species: string;
  local_tree_name: string;
  plantation_date: string;
  tree_count_at_point: string;
  sapling_source: string;
  land_owner_name: string;
  ownership_type: string;
  initial_tree_height: string;
  initial_stem_diameter_optional: string;
  health_condition_at_planting: HealthCondition;
  watering_status: string;
  protection_status: string;
  notes_or_observations: string;
  reference_photo_at_planting: string;
  reference_angle_note: string;
  followup_due_date: string;
  status: TreeStatus;
  // Computed
  points_earned?: number;
  ai_growth_score?: string;
  estimated_carbon_kg?: string;
  [key: string]: string | number | undefined;
}

export interface TreeFollowup {
  followup_record_id: string;
  original_tree_record_id: string;
  followup_submission_date: string;
  followup_photo: string;
  current_tree_height: string;
  current_health_status: HealthCondition;
  survival_status: SurvivalStatus;
  disease_or_damage_note: string;
  watering_maintained: string;
  protection_maintained: string;
  user_comment: string;
  same_angle_confirmation: string;
  [key: string]: string;
}

export interface AIEvaluation {
  evaluation_id: string;
  tree_record_id: string;
  followup_record_id: string;
  ai_growth_score: number;
  ai_health_score: number;
  ai_survival_score: number;
  ai_confidence: number;
  ai_summary: string;
  ai_recommended_points: number;
  evaluated_at: string;
  admin_override?: string;
}

export interface PointsLedger {
  entry_id: string;
  user_id: string;
  tree_record_id: string;
  points_type: string;
  points_amount: number;
  created_at: string;
  note: string;
}

export interface RedemptionRequest {
  request_id: string;
  user_id: string;
  request_date: string;
  points_requested: number;
  cash_value: number;
  bkash_number: string;
  bkash_account_name: string;
  redemption_status: RedemptionStatus;
  admin_note: string;
  processed_date?: string;
}

export interface Notification {
  notification_id: string;
  user_id: string;
  tree_record_id: string;
  type: string;
  message: string;
  status: ReminderStatus;
  scheduled_date: string;
  sent_date?: string;
}

export interface FormField {
  field_order: number;
  section: string;
  field_name: string;
  field_label: string;
  field_type: "text" | "number" | "date" | "textarea" | "dropdown" | "gps_lat" | "gps_lng" | "photo" | "hidden" | "checkbox";
  options: string;
  required: string;
  active: string;
  placeholder: string;
  help_text: string;
}

export interface GeoLocation {
  latitude: number | null;
  longitude: number | null;
  loading: boolean;
  error: string | null;
}

export interface DashboardStats {
  total_trees: number;
  followup_pending: number;
  verified_alive: number;
  total_points: number;
  redeemable_value: number;
  total_users: number;
  survival_rate: number;
  total_carbon_kg: number;
  total_paid: number;
}

export interface CarbonCalcRow {
  tree_id: string;
  species: string;
  planting_date: string;
  survival_status: string;
  health_status: string;
  verification_status: string;
  estimated_annual_co2_kg: number;
  [key: string]: string | number | undefined;
}

export interface CarbonDashboardRow {
  metric: string;
  value: string | number;
  [key: string]: string | number | undefined;
}
