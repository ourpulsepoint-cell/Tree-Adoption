import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { fetchTreeRecords, fetchFollowupFormFields, submitFollowup, uploadPhoto } from "@/services/api";
import { TreeSubmission, FormField } from "@/types/tree";
import FormFieldRenderer from "@/components/FormFieldRenderer";
import PhotoField from "@/components/PhotoField";
import { Loader2, CheckCircle2, AlertCircle, RefreshCw, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from "lucide-react";

export default function FollowUpPage() {
  const { user } = useAuth();
  const [trees, setTrees] = useState<TreeSubmission[]>([]);
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTree, setSelectedTree] = useState<TreeSubmission | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const normalPhone = user?.phone?.replace(/[^0-9]/g, "") || "";
    const userEmail = (user?.phone || "").includes("@") ? user!.phone.toLowerCase().trim() : "";
    Promise.all([fetchTreeRecords(), fetchFollowupFormFields()])
      .then(([allTrees, formFields]) => {
        const dueTrees = allTrees.filter(t => {
          const tid = String(t.planter_user_id || "").trim();
          const tmob = String(t.mobile_number || "").replace(/[^0-9]/g, "");
          const tidNorm = tid.replace(/[^0-9]/g, "");
          const matchByPhone = normalPhone && (tidNorm === normalPhone || tmob === normalPhone);
          const matchByEmail = userEmail && tid.toLowerCase() === userEmail;
          return (matchByPhone || matchByEmail) &&
            (t.status === "followup_due" || t.status === "new");
        });
        const now = new Date();
        const filtered = dueTrees.filter(t => {
          if (t.followup_due_date) return new Date(t.followup_due_date) <= now;
          if (t.plantation_date) {
            const due = new Date(t.plantation_date);
            due.setMonth(due.getMonth() + 6);
            return due <= now;
          }
          return false;
        });
        setTrees(filtered.length > 0 ? filtered : dueTrees);

        const active = formFields
          .filter(f => f.active?.toLowerCase() === "yes")
          .sort((a, b) => Number(a.field_order) - Number(b.field_order));
        setFields(active);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  const sections = useMemo(() => {
    const map = new Map<string, FormField[]>();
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

  const handlePhotoUpload = async (base64: string, fileName: string, fieldName: string) => {
    if (!base64) { handleChange(fieldName, ""); return; }
    setUploadingPhoto(true);
    try {
      const url = await uploadPhoto(base64, fileName);
      handleChange(fieldName, url);
    } catch (err) { console.error(err); }
    finally { setUploadingPhoto(false); }
  };

  const validateCurrentStep = (): boolean => {
    if (!sections[currentStep]) return true;
    const [, sectionFields] = sections[currentStep];
    const newErrors: Record<string, string> = {};
    sectionFields.forEach(f => {
      if (f.required?.toLowerCase() === "yes" && f.field_type !== "hidden") {
        const val = formData[f.field_name] || "";
        if (!val.trim()) newErrors[f.field_name] = `${f.field_label} is required`;
      }
    });
    setErrors(prev => ({ ...prev, ...newErrors }));
    return Object.keys(newErrors).length === 0;
  };

  const goNext = () => { if (validateCurrentStep() && currentStep < totalSteps - 1) setCurrentStep(s => s + 1); };
  const goPrev = () => { if (currentStep > 0) setCurrentStep(s => s - 1); };

  const handleSubmit = async () => {
    if (!selectedTree || !validateCurrentStep()) return;
    setSubmitting(true);
    setResult(null);

    const payload: Record<string, string> = {
      followup_record_id: crypto.randomUUID(),
      original_tree_record_id: selectedTree.record_id,
      followup_submission_date: new Date().toISOString(),
      ...formData,
    };

    try {
      const res = await submitFollowup(payload);
      setResult(res);
      if (res.success) {
        setSelectedTree(null);
        setFormData({});
        setCurrentStep(0);
        setTrees(prev => prev.filter(t => t.record_id !== selectedTree.record_id));
      }
    } catch {
      setResult({ success: false, message: "Submission failed." });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading follow-up tasks...</p>
      </div>
    );
  }

  // Get original photo for reference
  const driveToThumb = (url: string) => {
    if (!url) return "";
    // /file/d/ID/... format
    const fileMatch = url.match(/\/file\/d\/([^/]+)/);
    if (fileMatch) return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w400`;
    // /uc?id=ID format
    const ucMatch = url.match(/[?&]id=([^&]+)/);
    if (ucMatch) return `https://drive.google.com/thumbnail?id=${ucMatch[1]}&sz=w400`;
    return url;
  };

  const originalPhoto = selectedTree
    ? ((selectedTree as any).reference_photo || selectedTree.reference_photo_at_planting || "")
    : "";
  const originalPhotoUrl = driveToThumb(originalPhoto);
  const angleNote = selectedTree
    ? ((selectedTree as any).angle_note || selectedTree.reference_angle_note || "")
    : "";

  const isLastStep = currentStep === totalSteps - 1;
  const currentSection = sections[currentStep];

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-28">
      <h2 className="section-header">6-Month Follow-Up</h2>

      {result && (
        <div className={`mb-4 p-4 rounded-lg flex items-start gap-3 ${
          result.success ? "bg-success/10 text-success border border-success/30" : "bg-destructive/10 text-destructive border border-destructive/30"
        }`}>
          {result.success ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <p className="text-sm font-medium">{result.message}</p>
        </div>
      )}

      {!selectedTree ? (
        <>
          {trees.length === 0 ? (
            <div className="text-center py-12">
              <RefreshCw className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No follow-ups due at this time.</p>
              <p className="text-xs text-muted-foreground mt-1">Follow-ups become available 6 months after planting.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground mb-2">{trees.length} tree(s) need follow-up:</p>
              {trees.map((tree, i) => (
                <button key={tree.record_id || i} onClick={() => { setSelectedTree(tree); setCurrentStep(0); setFormData({}); }}
                  className="w-full field-card text-left hover:border-primary transition-colors">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{tree.tree_species || "Tree"}</p>
                      <p className="text-xs text-muted-foreground">{(tree as any).specific_area || tree.village_or_area}, {(tree as any).gen_area || tree.district}</p>
                      <p className="text-xs text-muted-foreground">Planted: {new Date(tree.plantation_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" })}</p>
                    </div>
                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div>
          <button onClick={() => { setSelectedTree(null); setFormData({}); setCurrentStep(0); }}
            className="flex items-center gap-1 text-sm text-primary font-medium mb-4">
            <ChevronUp size={16} /> Back to list
          </button>

          {/* Tree info card */}
          <div className="field-card mb-4">
            <p className="font-semibold text-lg">{selectedTree.tree_species}</p>
            <p className="text-sm text-muted-foreground">{(selectedTree as any).specific_area || selectedTree.village_or_area}, {(selectedTree as any).gen_area || selectedTree.district}</p>
            <p className="text-sm text-muted-foreground">Planted: {new Date(selectedTree.plantation_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" })}</p>
            {angleNote && (
              <p className="text-xs text-info mt-1">📐 Previous angle: {angleNote}</p>
            )}
          </div>

          {/* Original photo reference */}
          {originalPhoto && (
            <div className="field-card mb-4">
              <p className="text-xs font-semibold text-muted-foreground mb-2">📸 Original Planting Photo (for reference)</p>
              <img
                src={originalPhotoUrl}
                alt="Original planting"
                className="w-full h-40 object-cover rounded-lg border"
                referrerPolicy="no-referrer"
              />
              <div className="mt-2 space-y-0.5">
                {(selectedTree as any).initial_height_inch && (
                  <p className="text-xs text-muted-foreground">📏 Previous height: {(selectedTree as any).initial_height_inch} inches</p>
                )}
                {angleNote && (
                  <p className="text-xs text-muted-foreground">📐 Angle note: {angleNote} — Please retake from the same position</p>
                )}
              </div>
            </div>
          )}

          {/* Step indicator */}
          {totalSteps > 1 && (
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
          )}

          {/* Dynamic form fields */}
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
                        onUpload={(b64, fn) => handlePhotoUpload(b64, fn, field.field_name)}
                        uploading={uploadingPhoto}
                        showAngleGuide
                        previousPhoto={originalPhotoUrl}
                        previousAngleNote={angleNote}
                        error={errors[field.field_name]}
                      />
                    );
                  }
                  if (field.field_type === "checkbox") {
                    return (
                      <label key={field.field_name} className="flex items-center gap-3 py-2 cursor-pointer">
                        <input type="checkbox" checked={formData[field.field_name] === "yes"}
                          onChange={e => handleChange(field.field_name, e.target.checked ? "yes" : "no")}
                          className="w-5 h-5 rounded border-border text-primary focus:ring-primary" />
                        <span className="text-sm text-foreground">{field.field_label}</span>
                      </label>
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

          {/* Side-by-side comparison */}
          {formData.followup_photo && originalPhotoUrl && (
            <div className="grid grid-cols-2 gap-2 mb-4">
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-1">Original</p>
                <img
                  src={originalPhotoUrl}
                  alt="Original" className="w-full h-32 object-cover rounded-lg border"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-1">Now</p>
                <img src={driveToThumb(formData.followup_photo)} alt="Current" className="w-full h-32 object-cover rounded-lg border" referrerPolicy="no-referrer" />
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="fixed bottom-0 left-0 right-0 bg-card/95 backdrop-blur border-t p-4 z-40">
            <div className="max-w-lg mx-auto flex gap-3">
              <button type="button" onClick={currentStep === 0 ? () => { setSelectedTree(null); setFormData({}); } : goPrev}
                className="flex items-center justify-center gap-1 px-4 py-3 rounded-lg border border-border text-foreground font-medium transition-opacity">
                <ChevronLeft className="w-5 h-5" /> {currentStep === 0 ? "Cancel" : "Back"}
              </button>
              {isLastStep ? (
                <button type="button" onClick={handleSubmit} disabled={submitting || uploadingPhoto}
                  className="btn-submit flex items-center justify-center gap-2 flex-1">
                  {submitting ? (<><Loader2 className="w-5 h-5 animate-spin" /> Submitting...</>) : "Submit Follow-Up"}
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
      )}
    </div>
  );
}
