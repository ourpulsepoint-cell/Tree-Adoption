// ============================================================
// AI Growth Evaluation — Placeholder Module
// Connect OpenAI/Gemini Vision API here later
// ============================================================

import { AI_CONFIG } from "@/config/app";

export interface AIEvaluationResult {
  growth_score: number;    // 0-100
  health_score: number;    // 0-100
  survival_score: number;  // 0-100
  confidence: number;      // 0-1
  summary: string;
  recommended_points: number;
}

/**
 * Placeholder AI evaluation.
 * Uses simple rule-based logic until a real vision API is connected.
 */
export async function evaluateGrowth(params: {
  originalPhotoUrl: string;
  followupPhotoUrl: string;
  survivalStatus: string;
  currentHealth: string;
  initialHeight?: string;
  currentHeight?: string;
}): Promise<AIEvaluationResult> {
  // If real AI is enabled, call the API
  if (AI_CONFIG.enabled) {
    // TODO: Implement real API call
    // const response = await fetch('https://api.openai.com/v1/...', { ... });
    console.log("AI evaluation would use:", AI_CONFIG.provider);
  }

  // Placeholder rule-based evaluation
  const isAlive = params.survivalStatus === "alive";
  const health = params.currentHealth?.toLowerCase();

  if (!isAlive) {
    return {
      growth_score: 0,
      health_score: 0,
      survival_score: 0,
      confidence: 0.9,
      summary: `Tree is ${params.survivalStatus}. No growth detected.`,
      recommended_points: 0,
    };
  }

  let growth_score = 50;
  let health_score = 50;

  // Adjust based on health
  if (health === "excellent") { health_score = 95; growth_score = 85; }
  else if (health === "good") { health_score = 75; growth_score = 70; }
  else if (health === "fair") { health_score = 50; growth_score = 45; }
  else if (health === "weak") { health_score = 25; growth_score = 20; }

  // Adjust based on height growth
  const initialH = parseFloat(params.initialHeight || "0");
  const currentH = parseFloat(params.currentHeight || "0");
  if (initialH > 0 && currentH > initialH) {
    const growthPct = ((currentH - initialH) / initialH) * 100;
    growth_score = Math.min(100, growth_score + growthPct * 0.5);
  }

  const survival_score = 90;
  const confidence = 0.6; // Low confidence for placeholder

  let recommended_points = 0;
  if (health_score >= 80) recommended_points = 30;
  else if (health_score >= 60) recommended_points = 20;
  else if (health_score >= 40) recommended_points = 10;

  return {
    growth_score: Math.round(growth_score),
    health_score: Math.round(health_score),
    survival_score,
    confidence,
    summary: `Tree is alive with ${health} health. Growth score: ${Math.round(growth_score)}/100. (Placeholder AI — connect vision API for accurate results)`,
    recommended_points,
  };
}
