import { CARBON_FACTORS } from "@/config/app";

/**
 * Estimate carbon sequestration for a tree
 * Simple model: CO2 per year based on species and age
 */
export function estimateCarbonKg(species: string, ageMonths: number, isAlive: boolean): number {
  if (!isAlive) return 0;
  const key = species?.toLowerCase().replace(/\s+/g, "_") || "default";
  const annualRate = CARBON_FACTORS[key] || CARBON_FACTORS.default;
  return Math.round((annualRate * ageMonths) / 12 * 10) / 10;
}

export function estimateCO2Capture(carbonKg: number): number {
  return Math.round(carbonKg * 3.67 * 10) / 10; // CO2 = carbon * 3.67
}

export function formatCarbon(kg: number): string {
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)} tonnes`;
  return `${kg.toFixed(1)} kg`;
}
