import { useState, useEffect } from "react";
import { FormField } from "@/types/tree";
import { fetchFormFields, fetchCarbonSpecies } from "@/services/api";

export function useFormFields() {
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchFormFields(), fetchCarbonSpecies()])
      .then(([data, species]) => {
        let active = data
          .filter((f) => f.active?.toLowerCase() === "yes")
          .sort((a, b) => Number(a.field_order) - Number(b.field_order));

        // Override tree_species dropdown with Carbon_Species sheet data
        if (species.length > 0) {
          active = active.map((f) =>
            f.field_name === "tree_species"
              ? { ...f, field_type: "dropdown", options: species.join(","), placeholder: "Select species" }
              : f
          );
        }

        setFields(active);
      })
      .catch((err) => {
        console.error("Failed to fetch form fields:", err);
        setError("Failed to load form. Please try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  return { fields, loading, error };
}