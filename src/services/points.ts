import { POINTS_CONFIG } from "@/config/app";
import { HealthCondition, SurvivalStatus } from "@/types/tree";

export interface PointsCalculation {
  plantation_points: number;
  followup_points: number;
  growth_bonus: number;
  survival_bonus: number;
  total: number;
  breakdown: string[];
}

export function calculatePoints(params: {
  hasFollowup: boolean;
  survivalStatus?: SurvivalStatus;
  healthCondition?: HealthCondition;
  isVerified?: boolean;
  cycleCount?: number;
}): PointsCalculation {
  const breakdown: string[] = [];
  let total = 0;

  // Base plantation points
  const plantation_points = POINTS_CONFIG.plantation_submission;
  total += plantation_points;
  breakdown.push(`Plantation submitted: +${plantation_points}`);

  let followup_points = 0;
  let growth_bonus = 0;
  let survival_bonus = 0;

  if (params.hasFollowup) {
    followup_points = POINTS_CONFIG.followup_submitted;
    total += followup_points;
    breakdown.push(`Follow-up submitted: +${followup_points}`);

    if (params.survivalStatus === "alive") {
      if (params.healthCondition === "excellent") {
        growth_bonus = POINTS_CONFIG.excellent_growth_bonus;
        breakdown.push(`Excellent growth: +${growth_bonus}`);
      } else if (params.healthCondition === "good") {
        growth_bonus = POINTS_CONFIG.healthy_growth_bonus;
        breakdown.push(`Healthy growth: +${growth_bonus}`);
      }
      total += growth_bonus;

      if (params.isVerified) {
        survival_bonus = POINTS_CONFIG.verified_survival_bonus;
        total += survival_bonus;
        breakdown.push(`Verified survival: +${survival_bonus}`);
      }
    } else if (params.survivalStatus === "dead" || params.survivalStatus === "missing") {
      breakdown.push(`Tree dead/missing: +0`);
    }

    // Loyalty bonus
    if (params.cycleCount && params.cycleCount > 1) {
      const loyalty = POINTS_CONFIG.loyalty_bonus_per_cycle * (params.cycleCount - 1);
      total += loyalty;
      breakdown.push(`Loyalty bonus (${params.cycleCount} cycles): +${loyalty}`);
    }
  }

  return { plantation_points, followup_points, growth_bonus, survival_bonus, total, breakdown };
}
