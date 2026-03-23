import { FormField } from "@/types/tree";

interface Props {
  field: FormField;
  value: string;
  onChange: (name: string, value: string) => void;
  error?: string;
}

export default function FormFieldRenderer({ field, value, onChange, error }: Props) {
  const handleChange = (val: string) => onChange(field.field_name, val);

  if (field.field_type === "hidden") return null;

  return (
    <div className="mb-4">
      <label className="block text-sm font-semibold text-foreground mb-1">
        {field.field_label}
        {field.required?.toLowerCase() === "yes" && <span className="text-accent ml-1">*</span>}
      </label>
      {field.help_text && <p className="text-xs text-muted-foreground mb-2">{field.help_text}</p>}
      {renderInput(field, value, handleChange)}
      {error && <p className="validation-error">{error}</p>}
    </div>
  );
}

function renderInput(field: FormField, value: string, onChange: (v: string) => void) {
  switch (field.field_type) {
    case "text":
    case "gps_lat":
    case "gps_lng":
      return (
        <input
          type="text"
          className="input-field"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          inputMode={field.field_type.startsWith("gps") ? "decimal" : "text"}
        />
      );
    case "number":
      return (
        <input
          type="number"
          className="input-field"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          inputMode="decimal"
          step="any"
        />
      );
    case "date":
      return (
        <input type="date" className="input-field" value={value} onChange={(e) => onChange(e.target.value)} />
      );
    case "textarea":
      return (
        <textarea
          className="input-field min-h-[100px] resize-y"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={4}
        />
      );
    case "dropdown": {
      const options = field.options?.split(",").map((o) => o.trim()).filter(Boolean) || [];
      return (
        <select className="input-field" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{field.placeholder || "Select..."}</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      );
    }
    case "checkbox":
      return (
        <label className="flex items-center gap-3 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={value === "yes"}
            onChange={(e) => onChange(e.target.checked ? "yes" : "no")}
            className="w-5 h-5 rounded border-border text-primary focus:ring-primary"
          />
          <span className="text-sm text-foreground">{field.placeholder || "Yes"}</span>
        </label>
      );
    default:
      return null;
  }
}
