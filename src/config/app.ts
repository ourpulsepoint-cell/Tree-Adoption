// ============================================================
// App Configuration — all configurable values in one place
// ============================================================

export const APP_NAME = "Tree Plantation Monitor";

// Google Sheet ID for data storage
export const GOOGLE_SHEET_ID = "1VeSDaYquLZjfgRBWKz9rVZ5PkWAi4oHH";

// Google Drive folder for photos
export const GOOGLE_DRIVE_FOLDER_ID = "18Y6D9n12AWc_YO6q3S4bEzw63GJ5vkdv";

// Apps Script URL — update this when deploying your own script
export const APPS_SCRIPT_URL =
  import.meta.env.VITE_APPS_SCRIPT_URL ||
  "https://script.google.com/macros/s/AKfycbzmKUHGSRQnLeLFl6HzjBlEBri77V5kP7JsKtlh7LXl_yjnUuxdupcGqZMeF5tvNLk_3A/exec";

// Follow-up period in months
export const FOLLOWUP_MONTHS = 6;

// Points configuration
export const POINTS_CONFIG = {
  plantation_submission: 10,
  followup_submitted: 15,
  healthy_growth_bonus: 20,
  excellent_growth_bonus: 30,
  verified_survival_bonus: 10,
  loyalty_bonus_per_cycle: 5,
  dead_tree: 0,
};

// Redemption configuration
export const REDEMPTION_CONFIG = {
  min_points_threshold: 100,
  points_to_bdt_rate: 2, // 1 point = 2 BDT
  currency: "BDT",
  payment_method: "bKash",
};

// AI evaluation placeholder config
export const AI_CONFIG = {
  enabled: false, // set true when connecting real vision API
  api_key_placeholder: "YOUR_AI_API_KEY",
  provider: "openai", // or "gemini"
};

// Carbon estimation factors (kg CO2 per year per tree, simplified)
export const CARBON_FACTORS: Record<string, number> = {
  default: 22,
  mango: 30,
  jackfruit: 28,
  neem: 25,
  mahogany: 35,
  teak: 32,
  rain_tree: 40,
  coconut: 18,
  bamboo: 15,
  eucalyptus: 20,
  banyan: 45,
};

// Bangladesh center coordinates
export const DEFAULT_CENTER: [number, number] = [23.8103, 90.4125];
