/**
 * Attrition and missingness sensitivity analysis computations.
 * Implements tipping-point analysis and bias assessment.
 *
 * References:
 * - Scharfstein, D.O., et al. (2014). Missing data in randomized controlled trials
 * - White, I.R., et al. (2011). Strategy for intention to treat analysis
 */

import { normalCdf, normalQuantile } from './statistics';
import { powerTwoSampleT, powerTwoProportions } from './power';
import type { Sidedness, OutcomeType, AttritionOutputs } from '@/types/study';

/**
 * Calculate observed effect under MCAR (Missing Completely At Random)
 * Under MCAR, the observed effect equals the true effect
 */
export function effectUnderMCAR(true_effect: number): number {
  return true_effect;
}

/**
 * Calculate observed effect under MNAR with specified shift
 * The shift parameter represents how much worse (or better) missing outcomes
 * are compared to observed outcomes
 *
 * @param true_effect - True treatment effect
 * @param dropout_control - Dropout rate in control arm
 * @param dropout_treatment - Dropout rate in treatment arm
 * @param shift_control - Mean shift among missing in control (positive = worse)
 * @param shift_treatment - Mean shift among missing in treatment (positive = worse)
 */
export function effectUnderMNAR(
  true_effect: number,
  dropout_control: number,
  dropout_treatment: number,
  shift_control: number,
  shift_treatment: number
): number {
  // Under MNAR, we impute missing values with a shift
  // Treatment mean: μ_T = (1-d_T) * μ_T_obs + d_T * (μ_T_obs + shift_T)
  // Control mean: μ_C = (1-d_C) * μ_C_obs + d_C * (μ_C_obs + shift_C)
  // Observed effect = μ_T - μ_C

  // The bias is: d_T * shift_T - d_C * shift_C
  const bias = dropout_treatment * shift_treatment - dropout_control * shift_control;

  return true_effect + bias;
}

/**
 * Calculate the bias magnitude from differential dropout
 */
export function biasMagnitude(
  dropout_control: number,
  dropout_treatment: number,
  shift_control: number,
  shift_treatment: number
): number {
  return dropout_treatment * shift_treatment - dropout_control * shift_control;
}

/**
 * Determine bias direction relative to the null
 */
export function biasDirection(
  true_effect: number,
  observed_effect: number
): 'toward_null' | 'away_from_null' | 'unknown' {
  if (Math.abs(observed_effect) < Math.abs(true_effect)) {
    return 'toward_null';
  } else if (Math.abs(observed_effect) > Math.abs(true_effect)) {
    return 'away_from_null';
  }
  return 'unknown';
}

/**
 * Calculate power loss due to dropout
 * Assumes dropouts reduce the effective sample size
 */
export function powerLossFromDropout(
  n_per_group: number,
  dropout_rate: number,
  effect_size: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness
): { original_power: number; adjusted_power: number; power_loss: number } {
  const cohens_d = effect_size / sd;

  // Original power with full sample
  const original_power = powerTwoSampleT(n_per_group, cohens_d, alpha, sidedness);

  // Effective sample size after dropout
  const effective_n = n_per_group * (1 - dropout_rate);
  const adjusted_power = powerTwoSampleT(effective_n, cohens_d, alpha, sidedness);

  return {
    original_power,
    adjusted_power,
    power_loss: original_power - adjusted_power,
  };
}

/**
 * Calculate the tipping point: the shift value that nullifies the effect
 *
 * For a treatment effect to be nullified, we need:
 * observed_effect = true_effect + bias = 0
 * Therefore: bias = -true_effect
 *
 * If shift is the same in both arms:
 * bias = d_T * shift - d_C * shift = (d_T - d_C) * shift = -true_effect
 * shift = -true_effect / (d_T - d_C)
 *
 * If shift only applies to treatment arm:
 * d_T * shift = -true_effect
 * shift = -true_effect / d_T
 */
export function tippingPoint(
  true_effect: number,
  dropout_control: number,
  dropout_treatment: number,
  shift_mode: 'both' | 'treatment_only' = 'both'
): number {
  if (shift_mode === 'treatment_only') {
    if (dropout_treatment === 0) return Infinity;
    return -true_effect / dropout_treatment;
  }

  const diff = dropout_treatment - dropout_control;
  if (Math.abs(diff) < 0.001) {
    // Similar dropout rates - need very large shift if both arms affected
    // In this case, shifts cancel out, so tipping point is undefined/infinite
    if (Math.abs(dropout_treatment) < 0.001) return Infinity;
    return -true_effect / dropout_treatment; // Fallback to treatment-only
  }

  return -true_effect / diff;
}

/**
 * Complete attrition sensitivity analysis
 */
export function analyzeAttrition(
  n_per_group: number,
  true_effect: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  dropout_control: number,
  dropout_treatment: number,
  sensitivity_shift: number
): AttritionOutputs {
  // Calculate bias assuming same shift in both arms
  const bias = biasMagnitude(
    dropout_control,
    dropout_treatment,
    sensitivity_shift,
    sensitivity_shift
  );

  const observed_effect = true_effect + bias;

  // Determine direction
  const direction = biasDirection(true_effect, observed_effect);

  // Calculate power loss
  const avg_dropout = (dropout_control + dropout_treatment) / 2;
  const { original_power, adjusted_power, power_loss } = powerLossFromDropout(
    n_per_group,
    avg_dropout,
    true_effect,
    sd,
    alpha,
    sidedness
  );

  // Calculate tipping point
  const tip = tippingPoint(true_effect, dropout_control, dropout_treatment);

  return {
    bias_magnitude: Math.abs(bias),
    bias_direction: direction,
    power_loss,
    tipping_point: tip,
    adjusted_power,
  };
}

/**
 * Generate tipping point curve data
 * Shows how different dropout rates affect the tipping point
 */
export function generateTippingPointCurve(
  dropout_range: number[],
  true_effect: number,
  dropout_diff_ratio: number = 1.5 // treatment dropout / control dropout
): { dropout: number; tipping_point: number }[] {
  return dropout_range.map(dropout => {
    const dropout_control = dropout;
    const dropout_treatment = dropout * dropout_diff_ratio;
    const tip = tippingPoint(true_effect, dropout_control, dropout_treatment);
    return {
      dropout,
      tipping_point: Math.abs(tip) > 100 ? 100 * Math.sign(tip) : tip
    };
  });
}

/**
 * Generate bias curve for different sensitivity parameter values
 */
export function generateBiasCurve(
  shift_range: number[],
  dropout_control: number,
  dropout_treatment: number
): { shift: number; bias: number }[] {
  return shift_range.map(shift => ({
    shift,
    bias: biasMagnitude(dropout_control, dropout_treatment, shift, shift),
  }));
}

/**
 * Generate power vs dropout curve
 */
export function generatePowerDropoutCurve(
  dropout_range: number[],
  n_per_group: number,
  effect_size: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness
): { dropout: number; power: number }[] {
  const cohens_d = effect_size / sd;

  return dropout_range.map(dropout => {
    const effective_n = n_per_group * (1 - dropout);
    const power = powerTwoSampleT(effective_n, cohens_d, alpha, sidedness);
    return { dropout, power };
  });
}

/**
 * Sensitivity analysis for binary outcomes
 */
export function analyzeAttritionBinary(
  n_per_group: number,
  baseline_rate: number,
  treatment_rate: number,
  alpha: number,
  sidedness: Sidedness,
  dropout_control: number,
  dropout_treatment: number,
  outcome_shift_control: number, // Shift in event probability for missing in control
  outcome_shift_treatment: number // Shift in event probability for missing in treatment
): AttritionOutputs {
  // Observed rates accounting for missing
  const observed_control = (1 - dropout_control) * baseline_rate +
    dropout_control * (baseline_rate + outcome_shift_control);
  const observed_treatment = (1 - dropout_treatment) * treatment_rate +
    dropout_treatment * (treatment_rate + outcome_shift_treatment);

  const true_effect = treatment_rate - baseline_rate;
  const observed_effect = observed_treatment - observed_control;
  const bias = observed_effect - true_effect;

  const direction = biasDirection(true_effect, observed_effect);

  // Power calculation
  const avg_dropout = (dropout_control + dropout_treatment) / 2;
  const effective_n = n_per_group * (1 - avg_dropout);

  const original_power = powerTwoProportions(
    n_per_group, baseline_rate, treatment_rate, alpha, sidedness
  );
  const adjusted_power = powerTwoProportions(
    effective_n, baseline_rate, treatment_rate, alpha, sidedness
  );

  const power_loss = original_power - adjusted_power;

  // Tipping point for binary
  const tip = tippingPoint(true_effect, dropout_control, dropout_treatment);

  return {
    bias_magnitude: Math.abs(bias),
    bias_direction: direction,
    power_loss,
    tipping_point: tip,
    adjusted_power,
  };
}
