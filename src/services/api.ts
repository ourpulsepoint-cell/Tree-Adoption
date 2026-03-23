import { FormField, TreeSubmission, TreeFollowup, CarbonCalcRow, CarbonDashboardRow } from "@/types/tree";
import { APPS_SCRIPT_URL } from "@/config/app";

const REQUEST_TIMEOUT_MS = 30000;
const UPLOAD_TIMEOUT_MS = 90000;

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

// ============================================================
// Form Fields
// ============================================================
export async function fetchFormFields(): Promise<FormField[]> {
  if (!APPS_SCRIPT_URL) return getTreeFormFields();
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=form`);
    if (!Array.isArray(data) || data.length === 0) throw new Error("Not array");
    // Validate that the response contains tree fields, not canal fields
    const hasTreeFields = (data as FormField[]).some(
      (f) => f.field_name === "planter_name" || f.field_name === "tree_species" || f.field_name === "plantation_date"
    );
    if (!hasTreeFields) {
      console.warn("API returned non-tree fields, using built-in tree form fields");
      return getTreeFormFields();
    }
    return data as FormField[];
  } catch {
    return getTreeFormFields();
  }
}

// ============================================================
// Tree Submissions
// ============================================================
export async function fetchTreeRecords(): Promise<TreeSubmission[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=records`);
    return Array.isArray(data) ? (data as TreeSubmission[]) : [];
  } catch {
    return [];
  }
}

export async function submitTreeRecord(formData: Record<string, string>): Promise<{ success: boolean; message: string }> {
  if (!APPS_SCRIPT_URL) return { success: true, message: "Demo mode: submission simulated." };
  return fetchJSON<{ success: boolean; message: string }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "submit", data: formData }),
  });
}

// ============================================================
// Follow-ups
// ============================================================
export async function fetchFollowupFormFields(): Promise<FormField[]> {
  if (!APPS_SCRIPT_URL) return getFollowupFormFields();
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=followup_form`);
    if (!Array.isArray(data) || data.length === 0) throw new Error("Not array");
    return data as FormField[];
  } catch {
    return getFollowupFormFields();
  }
}

export async function fetchFollowups(): Promise<TreeFollowup[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=followups`);
    return Array.isArray(data) ? (data as TreeFollowup[]) : [];
  } catch {
    return [];
  }
}

export async function submitFollowup(formData: Record<string, string>): Promise<{ success: boolean; message: string }> {
  if (!APPS_SCRIPT_URL) return { success: true, message: "Follow-up submitted (demo)." };
  return fetchJSON<{ success: boolean; message: string }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "submitFollowup", data: formData }),
  });
}
// ============================================================
// Photo Upload
// ============================================================
export async function uploadPhoto(base64Data: string, fileName: string): Promise<string> {
  if (!APPS_SCRIPT_URL) return "https://via.placeholder.com/400x300?text=Demo+Photo";

  const safeFileName = (fileName || `photo_${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, "_");
  const normalizedData = String(base64Data || "").replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

  const tryUpload = async (): Promise<string> => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
    try {
      const res = await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "uploadPhoto", data: normalizedData, fileName: safeFileName }),
        signal: controller.signal,
      });

      if (!res.ok) throw new Error(`Upload failed: ${res.status}`);

      const raw = await res.text();
      let parsed: Record<string, unknown> = {};

      try {
        parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      } catch {
        parsed = { url: raw?.trim() || "" };
      }

      const candidate = [
        parsed.url,
        parsed.photoUrl,
        parsed.photo_url,
        parsed.fileUrl,
        parsed.driveUrl,
        typeof parsed.data === "object" && parsed.data !== null ? (parsed.data as Record<string, unknown>).url : null,
      ].find((v) => typeof v === "string" && v.trim().length > 0) as string | undefined;

      if (!candidate) throw new Error("Upload response did not contain a valid photo URL");
      return candidate;
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await tryUpload();
    } catch (err) {
      lastError = err;
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 800));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Photo upload failed");
}

// ============================================================
// Redemption
// ============================================================
export async function submitRedemptionRequest(data: Record<string, string>): Promise<{ success: boolean; message: string }> {
  if (!APPS_SCRIPT_URL) return { success: true, message: "Redemption request submitted (demo)." };
  return fetchJSON<{ success: boolean; message: string }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "submitRedemption", data }),
  });
}

export async function fetchRedemptions(): Promise<any[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=redemptions`);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// ============================================================
// Carbon Data (read-only from Google Sheets)
// ============================================================
export async function fetchCarbonCalc(): Promise<CarbonCalcRow[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=carbon_calc`);
    return Array.isArray(data) ? (data as CarbonCalcRow[]) : [];
  } catch {
    return [];
  }
}

export async function fetchCarbonSpecies(): Promise<string[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=carbon_species&_ts=${Date.now()}`);
    if (!Array.isArray(data)) return [];
    // The first column header varies — grab the first key's value from each row
    return (data as Record<string, unknown>[])
      .map(row => {
        const firstKey = Object.keys(row)[0] || "";
        return String(row[firstKey] || "").trim();
      })
      .filter(v => v && v.toLowerCase() !== "species" && !v.toLowerCase().includes("editable"));
  } catch {
    return [];
  }
}

export async function fetchCarbonDashboard(): Promise<Record<string, string | number>> {
  if (!APPS_SCRIPT_URL) return {};
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=carbon_dashboard&_ts=${Date.now()}`);

    const KPI_TO_KEY: Record<string, string> = {
      "total trees planted": "total_trees_planted",
      "alive trees": "alive_trees",
      "survival rate": "survival_rate",
      "estimated annual co2 (kg)": "estimated_annual_co2_kg",
      "estimated annual co2 (t)": "estimated_annual_co2_t",
      "verified estimated co2 (t)": "verified_estimated_co2_t",
      "risk-adjusted co2 (t)": "risk_adjusted_co2_t",
      "estimated value (bdt)": "estimated_value_bdt",
    };

    const toNumber = (value: unknown): number => {
      if (typeof value === "number") return value;
      if (typeof value !== "string") return 0;
      const v = value.trim();
      if (!v) return 0;
      const percent = v.match(/^(-?\d+(?:\.\d+)?)\s*%$/);
      if (percent) return Number(percent[1]);
      const parsed = Number(v);
      return Number.isFinite(parsed) ? parsed : 0;
    };

    const map: Record<string, string | number> = {};

    // Handle flat object response: {"Total trees planted": 1, ...}
    if (!Array.isArray(data)) {
      if (typeof data === "object" && data !== null) {
        for (const [label, rawVal] of Object.entries(data as Record<string, unknown>)) {
          const key = KPI_TO_KEY[label.toLowerCase().replace(/\s+/g, " ").trim()];
          if (key) map[key] = toNumber(rawVal);
        }
        console.log("[CarbonDashboard] flat:", JSON.stringify(map));
        return map;
      }
      return {};
    }

    // Handle array response (legacy format)
    for (const row of data as Record<string, any>[]) {
      const keys = Object.keys(row);
      let kpiLabel = "";
      let rawValue: unknown = "";
      for (const k of keys) {
        if (k === "") rawValue = row[k];
        else kpiLabel = String(row[k] || "").trim();
      }
      if (!kpiLabel) continue;
      const key = KPI_TO_KEY[kpiLabel.toLowerCase().replace(/\s+/g, " ").trim()];
      if (key) map[key] = toNumber(rawValue);
    }

    console.log("[CarbonDashboard] array:", JSON.stringify(map));
    return map;
  } catch {
    return {};
  }
}

// ============================================================
// Map Layers (reused from canal survey)
// ============================================================
export interface RemoteLayer {
  id: string;
  name: string;
  url: string;
  type: "geojson" | "wmts";
  visible: boolean;
}

export async function fetchLayers(): Promise<RemoteLayer[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=layers`);
    if (!Array.isArray(data)) return [];
    return data.map((raw: any) => {
      // Trim keys – the backend may return keys with leading spaces
      const l: Record<string, any> = {};
      for (const [k, v] of Object.entries(raw)) l[k.trim()] = v;
      return {
        id: String(l.id ?? `layer_${Date.now()}_${Math.random()}`),
        name: String(l.name ?? "Unnamed"),
        url: String(l.url ?? ""),
        type: (String(l.type ?? "geojson").trim() as "geojson" | "wmts"),
        visible: l.visible !== false && String(l.visible).trim() !== "false" && String(l.visible).trim() !== "no",
      };
    }).filter(l => l.url);
  } catch {
    return [];
  }
}

// ============================================================
// Registration & User Management
// ============================================================
export async function registerUser(data: Record<string, string>): Promise<{ success: boolean; message: string }> {
  if (!APPS_SCRIPT_URL) return { success: true, message: "Demo mode: registration simulated." };
  return fetchJSON<{ success: boolean; message: string }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "register", data }),
  });
}

export async function fetchUsers(): Promise<any[]> {
  if (!APPS_SCRIPT_URL) return [];
  try {
    const data = await fetchJSON<unknown>(`${APPS_SCRIPT_URL}?action=users`);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function adminUpdateUser(phone: string, updates: Record<string, string>): Promise<{ success: boolean }> {
  if (!APPS_SCRIPT_URL) return { success: true };
  return fetchJSON<{ success: boolean }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "updateuser", data: { phone, ...updates } }),
  });
}

// ============================================================
// Admin actions
// ============================================================
export async function adminApproveReward(recordId: string, points: number): Promise<{ success: boolean }> {
  if (!APPS_SCRIPT_URL) return { success: true };
  return fetchJSON<{ success: boolean }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "approveReward", data: { record_id: recordId, points } }),
  });
}

export async function adminUpdateRedemption(requestId: string, status: string, note: string): Promise<{ success: boolean }> {
  if (!APPS_SCRIPT_URL) return { success: true };
  return fetchJSON<{ success: boolean }>(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "updateRedemption", data: { request_id: requestId, status, admin_note: note } }),
  });
}

// ============================================================
// Demo form fields for tree planting
// ============================================================
function getTreeFormFields(): FormField[] {
  return [
    { field_order: 1, section: "Planter Info", field_name: "planter_name", field_label: "Planter Name", field_type: "text", options: "", required: "yes", active: "yes", placeholder: "Enter your name", help_text: "" },
    { field_order: 2, section: "Planter Info", field_name: "mobile_number", field_label: "Mobile Number", field_type: "text", options: "", required: "yes", active: "yes", placeholder: "01XXX XXXXXX", help_text: "" },
    { field_order: 3, section: "Planter Info", field_name: "district", field_label: "District", field_type: "text", options: "", required: "yes", active: "yes", placeholder: "Enter district", help_text: "" },
    { field_order: 4, section: "Planter Info", field_name: "upazila", field_label: "Upazila", field_type: "text", options: "", required: "yes", active: "yes", placeholder: "Enter upazila", help_text: "" },
    { field_order: 5, section: "Location", field_name: "union_or_ward", field_label: "Union / Ward", field_type: "text", options: "", required: "no", active: "yes", placeholder: "Union or ward name", help_text: "" },
    { field_order: 6, section: "Location", field_name: "village_or_area", field_label: "Village / Area", field_type: "text", options: "", required: "no", active: "yes", placeholder: "Village or area", help_text: "" },
    { field_order: 7, section: "Location", field_name: "latitude", field_label: "Latitude", field_type: "gps_lat", options: "", required: "yes", active: "yes", placeholder: "Detecting...", help_text: "Auto-detected from GPS" },
    { field_order: 8, section: "Location", field_name: "longitude", field_label: "Longitude", field_type: "gps_lng", options: "", required: "yes", active: "yes", placeholder: "Detecting...", help_text: "Auto-detected from GPS" },
    { field_order: 9, section: "Location", field_name: "planting_location_type", field_label: "Location Type", field_type: "dropdown", options: "Roadside,Homestead,School,Office,Park,Embankment,Forest Edge,Other", required: "yes", active: "yes", placeholder: "Select type", help_text: "" },
    { field_order: 10, section: "Tree Details", field_name: "tree_species", field_label: "Tree Species", field_type: "dropdown", options: "Mango,Jackfruit,Neem,Mahogany,Teak,Rain Tree,Coconut,Bamboo,Eucalyptus,Banyan,Guava,Litchi,Tamarind,Other", required: "yes", active: "yes", placeholder: "Select species", help_text: "" },
    { field_order: 11, section: "Tree Details", field_name: "local_tree_name", field_label: "Local Tree Name", field_type: "text", options: "", required: "no", active: "yes", placeholder: "Local/common name", help_text: "" },
    { field_order: 12, section: "Tree Details", field_name: "plantation_date", field_label: "Plantation Date", field_type: "date", options: "", required: "yes", active: "yes", placeholder: "", help_text: "" },
    { field_order: 13, section: "Tree Details", field_name: "tree_count_at_point", field_label: "Number of Trees", field_type: "number", options: "", required: "no", active: "yes", placeholder: "1", help_text: "Default 1 tree" },
    { field_order: 14, section: "Tree Details", field_name: "sapling_source", field_label: "Sapling Source", field_type: "dropdown", options: "Government,NGO,Private,Own Nursery,Other", required: "no", active: "yes", placeholder: "Select source", help_text: "" },
    { field_order: 15, section: "Ownership", field_name: "land_owner_name", field_label: "Land Owner Name", field_type: "text", options: "", required: "no", active: "yes", placeholder: "Land owner", help_text: "" },
    { field_order: 16, section: "Ownership", field_name: "ownership_type", field_label: "Ownership Type", field_type: "dropdown", options: "Own,Community,Government,Private,Institution", required: "no", active: "yes", placeholder: "Select type", help_text: "" },
    { field_order: 17, section: "Condition", field_name: "initial_tree_height", field_label: "Tree Height (cm)", field_type: "number", options: "", required: "no", active: "yes", placeholder: "Height in cm", help_text: "" },
    { field_order: 18, section: "Condition", field_name: "health_condition_at_planting", field_label: "Health Condition", field_type: "dropdown", options: "Excellent,Good,Fair,Weak", required: "yes", active: "yes", placeholder: "Select condition", help_text: "" },
    { field_order: 19, section: "Condition", field_name: "watering_status", field_label: "Watering Status", field_type: "dropdown", options: "Regular,Occasional,Rain Only,None", required: "no", active: "yes", placeholder: "Select", help_text: "" },
    { field_order: 20, section: "Condition", field_name: "protection_status", field_label: "Protection Status", field_type: "dropdown", options: "Fenced,Guarded,Open,Other", required: "no", active: "yes", placeholder: "Select", help_text: "" },
    { field_order: 21, section: "Photo & Notes", field_name: "reference_photo_at_planting", field_label: "Tree Photo", field_type: "photo", options: "", required: "yes", active: "yes", placeholder: "", help_text: "Take a photo of the planted tree. Stand back 2-3 meters." },
    { field_order: 22, section: "Photo & Notes", field_name: "reference_angle_note", field_label: "Photo Angle Note", field_type: "dropdown", options: "Facing North,Facing South,Facing East,Facing West,Standing beside road,2 meters from tree,Other", required: "no", active: "yes", placeholder: "Describe your position", help_text: "This helps retake from the same angle after 6 months" },
    { field_order: 23, section: "Photo & Notes", field_name: "notes_or_observations", field_label: "Notes / Observations", field_type: "textarea", options: "", required: "no", active: "yes", placeholder: "Any additional notes...", help_text: "" },
    { field_order: 24, section: "", field_name: "record_id", field_label: "", field_type: "hidden", options: "", required: "no", active: "yes", placeholder: "", help_text: "" },
  ];
}

// ============================================================
// Fallback follow-up form fields
// ============================================================
function getFollowupFormFields(): FormField[] {
  return [
    { field_order: 1, section: "Tree Status", field_name: "survival_status", field_label: "Survival Status", field_type: "dropdown", options: "Alive,Dead,Damaged,Missing", required: "yes", active: "yes", placeholder: "Select status", help_text: "Is the tree still alive?" },
    { field_order: 2, section: "Tree Status", field_name: "current_health_status", field_label: "Current Health", field_type: "dropdown", options: "Excellent,Good,Fair,Weak", required: "yes", active: "yes", placeholder: "Select health", help_text: "" },
    { field_order: 3, section: "Tree Status", field_name: "current_tree_height", field_label: "Current Height (inches)", field_type: "number", options: "", required: "no", active: "yes", placeholder: "Height in inches", help_text: "Approximate current height in inches" },
    { field_order: 4, section: "Maintenance", field_name: "watering_maintained", field_label: "Watering Maintained?", field_type: "dropdown", options: "Yes,No", required: "no", active: "yes", placeholder: "Select", help_text: "" },
    { field_order: 5, section: "Maintenance", field_name: "protection_maintained", field_label: "Protection Maintained?", field_type: "dropdown", options: "Yes,No", required: "no", active: "yes", placeholder: "Select", help_text: "" },
    { field_order: 6, section: "Observations", field_name: "disease_or_damage_note", field_label: "Disease/Damage Notes", field_type: "textarea", options: "", required: "no", active: "yes", placeholder: "Any disease or damage observed...", help_text: "" },
    { field_order: 7, section: "Observations", field_name: "user_comment", field_label: "Your Comment", field_type: "textarea", options: "", required: "no", active: "yes", placeholder: "Additional observations...", help_text: "" },
    { field_order: 8, section: "Photo", field_name: "followup_photo", field_label: "Current Tree Photo", field_type: "photo", options: "", required: "yes", active: "yes", placeholder: "", help_text: "Take a new photo from the same angle as before" },
    { field_order: 9, section: "Confirmation", field_name: "same_angle_confirmation", field_label: "Same Angle Confirmed", field_type: "checkbox", options: "", required: "no", active: "yes", placeholder: "", help_text: "I confirm the photo was taken from the same angle" },
  ];
}
