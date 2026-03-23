import { useState, useMemo, useEffect, lazy, Suspense } from "react";
import { useFormFields } from "@/hooks/useFormFields";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useAuth } from "@/contexts/AuthContext";
import { submitTreeRecord, uploadPhoto } from "@/services/api";
import { FOLLOWUP_MONTHS } from "@/config/app";
import FormFieldRenderer from "@/components/FormFieldRenderer";
import PhotoField from "@/components/PhotoField";
const LocationMap = lazy(() => import("@/components/LocationMap"));
import type { GeoAddress } from "@/components/LocationMap";
import { Loader2, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";

export default function TreeFormPage() {
  const { fields, loading: fieldsLoading, error: fieldsError } = useFormFields();
  const { geo, updatePosition } = useGeolocation();
  const { user } = useAuth();

  const [formData, setFormData] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ success: boolean; message: string } | null>(null);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!user || fields.length === 0) return;
    const nameField = fields.find(f => f.field_name === "planter_name");
    const phoneField = fields.find(f => f.field_name === "mobile_number");
    const distField = fields.find(f => f.field_name === "district");
    const upField = fields.find(f => f.field_name === "upazila");
    const isEmail = user.phone?.includes("@");
    setFormData(prev => {
      const u: Record<string, string> = {};
      if (nameField && !prev[nameField.field_name]) u[nameField.field_name] = user.name;
      if (phoneField && !prev[phoneField.field_name] && !isEmail) u[phoneField.field_name] = user.phone;
      if (distField && !prev[distField.field_name] && user.district) u[distField.field_name] = user.district;
      if (upField && !prev[upField.field_name] && user.upazila) u[upField.field_name] = user.upazila;
      // Store email separately for Google users
      if (isEmail && !prev["email"]) u["email"] = user.phone;
      return Object.keys(u).length ? { ...prev, ...u } : prev;
    });
  }, [user, fields]);

  const latField = fields.find(f => f.field_type === "gps_lat");
  const lngField = fields.find(f => f.field_type === "gps_lng");
  const effectiveLat = formData[latField?.field_name || "latitude"] || (geo.latitude?.toFixed(6) ?? "");
  const effectiveLng = formData[lngField?.field_name || "longitude"] || (geo.longitude?.toFixed(6) ?? "");

  const sections = useMemo(() => {
    const map = new Map<string, typeof fields>();
    fields.forEach(f => {
      const sec = f.section || "Other";
      if (!map.has(sec)) map.set(sec, []);
      map.get(sec)!.push(f);
    });
    return Array.from(map.entries());
  }, [fields]);

  const totalSteps = sections.length;

  const handleChange = (name: string, value: string) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: "" }));
  };

  const handleMapChange = (lat: number, lng: number) => {
    updatePosition(lat, lng);
    if (latField) handleChange(latField.field_name, lat.toFixed(6));
    if (lngField) handleChange(lngField.field_name, lng.toFixed(6));
  };

  const handleAddressChange = (addr: GeoAddress) => {
    if (addr.district) handleChange("district", addr.district);
    if (addr.upazila) handleChange("upazila", addr.upazila);
  };

  const handlePhotoUpload = async (base64: string, fileName: string) => {
    const pf = fields.find(f => f.field_type === "photo");
    if (!pf) return;

    if (!base64) {
      setFormData(prev => ({ ...prev, [pf.field_name]: "" }));
      setErrors(prev => ({ ...prev, [pf.field_name]: "" }));
      return;
    }

    setUploadingPhoto(true);
    try {
      const url = await uploadPhoto(base64, fileName);
      if (!url) throw new Error("No URL returned from upload");
      handleChange(pf.field_name, url);
      setErrors(prev => ({ ...prev, [pf.field_name]: "" }));
    } catch (err) {
      console.error("Photo upload failure:", err);
      setFormData(prev => ({ ...prev, [pf.field_name]: "" }));
      setErrors(prev => ({
        ...prev,
        [pf.field_name]: "Photo upload failed on mobile network. Please retake and try again.",
      }));
    }
    finally { setUploadingPhoto(false); }
  };

  const validateCurrentStep = (): boolean => {
    if (!sections[currentStep]) return true;
    const [, sectionFields] = sections[currentStep];
    const newErrors: Record<string, string> = {};
    sectionFields.forEach(f => {
      if (f.required?.toLowerCase() === "yes" && f.field_type !== "hidden") {
        let val = formData[f.field_name] || "";
        if (f.field_type === "gps_lat") val = effectiveLat;
        if (f.field_type === "gps_lng") val = effectiveLng;
        if (!val.trim()) newErrors[f.field_name] = `${f.field_label} is required`;
      }
    });
    setErrors(prev => ({ ...prev, ...newErrors }));
    return Object.keys(newErrors).length === 0;
  };

  const goNext = () => { if (validateCurrentStep() && currentStep < totalSteps - 1) setCurrentStep(s => s + 1); };
  const goPrev = () => { if (currentStep > 0) setCurrentStep(s => s - 1); };

  const handleSubmit = async () => {
    if (!validateCurrentStep()) return;
    setSubmitting(true);
    setSubmitResult(null);

    const plantDate = formData.plantation_date || new Date().toISOString().split("T")[0];
    const followupDate = new Date(plantDate);
    followupDate.setMonth(followupDate.getMonth() + FOLLOWUP_MONTHS);

    const payload: Record<string, string> = {
      record_id: crypto.randomUUID(),
      submission_date: new Date().toISOString(),
      planter_user_id: user?.phone || "",
      followup_due_date: followupDate.toISOString().split("T")[0],
      status: "new",
      ...formData,
    };

    if (latField && !payload[latField.field_name]) payload[latField.field_name] = effectiveLat;
    if (lngField && !payload[lngField.field_name]) payload[lngField.field_name] = effectiveLng;

    try {
      localStorage.setItem("tree_plantation_draft", JSON.stringify(payload));
      const result = await submitTreeRecord(payload);
      setSubmitResult(result);
      if (result.success) {
        setFormData({});
        setCurrentStep(0);
        localStorage.removeItem("tree_plantation_draft");
      }
    } catch {
      setSubmitResult({ success: false, message: "Submission failed. Draft saved locally." });
    } finally {
      setSubmitting(false);
    }
  };

  if (fieldsLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-muted-foreground font-medium">Loading tree planting form...</p>
      </div>
    );
  }

  if (fieldsError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 px-4">
        <AlertCircle className="w-10 h-10 text-destructive" />
        <p className="text-destructive font-medium text-center">{fieldsError}</p>
      </div>
    );
  }

  const isLastStep = currentStep === totalSteps - 1;
  const currentSection = sections[currentStep];

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-24 flex flex-col min-h-[calc(100vh-56px)] justify-center">
      {submitResult && (
        <div className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
          submitResult.success ? "bg-success/10 text-success border border-success/30" : "bg-destructive/10 text-destructive border border-destructive/30"
        }`}>
          {submitResult.success ? <CheckCircle2 size={20} className="mt-0.5 shrink-0" /> : <AlertCircle size={20} className="mt-0.5 shrink-0" />}
          <p className="text-sm font-medium">{submitResult.message}</p>
        </div>
      )}

      {/* Step indicator */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-primary">Step {currentStep + 1} of {totalSteps}</span>
          <span className="text-xs text-muted-foreground">{currentSection?.[0]}</span>
        </div>
        <div className="flex gap-1">
          {sections.map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= currentStep ? "bg-primary" : "bg-muted"}`} />
          ))}
        </div>
      </div>

      {/* Current section */}
      {currentSection && (
        <div className="mb-6">
          <div className="section-header">{currentSection[0]}</div>
          <div className="field-card">
            {currentSection[1].map(field => {
              if (field.field_type === "photo") {
                return (
                  <PhotoField
                    key={field.field_name}
                    label={field.field_label}
                    helpText={field.help_text}
                    required={field.required?.toLowerCase() === "yes"}
                    value={formData[field.field_name] || ""}
                    onUpload={handlePhotoUpload}
                    uploading={uploadingPhoto}
                    error={errors[field.field_name]}
                    showAngleGuide
                  />
                );
              }
              if (field.field_type === "gps_lat" || field.field_type === "gps_lng") {
                return (
                  <div key={field.field_name}>
                    <FormFieldRenderer
                      field={field}
                      value={formData[field.field_name] || (field.field_type === "gps_lat" ? effectiveLat : effectiveLng)}
                      onChange={handleChange}
                      error={errors[field.field_name]}
                    />
                    {field.field_type === "gps_lat" && (
                      <Suspense fallback={<div className="w-full h-72 rounded-lg bg-muted flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
                        <LocationMap
                          latitude={parseFloat(effectiveLat) || null}
                          longitude={parseFloat(effectiveLng) || null}
                          onPositionChange={handleMapChange}
                          onAddressChange={handleAddressChange}
                          loading={geo.loading}
                        />
                      </Suspense>
                    )}
                  </div>
                );
              }
              return (
                <FormFieldRenderer
                  key={field.field_name}
                  field={field}
                  value={formData[field.field_name] || ""}
                  onChange={handleChange}
                  error={errors[field.field_name]}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Sticky nav */}
      <div className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur border-t p-4 z-40">
        <div className="max-w-lg mx-auto flex gap-3">
          <button type="button" onClick={goPrev} disabled={currentStep === 0}
            className="flex items-center justify-center gap-1 px-4 py-3 rounded-lg border border-border text-foreground font-medium disabled:opacity-30 transition-opacity">
            <ChevronLeft className="w-5 h-5" /> Back
          </button>
          {isLastStep ? (
            <button type="button" onClick={handleSubmit} disabled={submitting || uploadingPhoto}
              className="btn-submit flex items-center justify-center gap-2 flex-1">
              {submitting ? (<><Loader2 className="w-5 h-5 animate-spin" /> Submitting...</>) : "Submit Tree"}
            </button>
          ) : (
            <button type="button" onClick={goNext}
              className="btn-submit flex items-center justify-center gap-2 flex-1">
              Next <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
