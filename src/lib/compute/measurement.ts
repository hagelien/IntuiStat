/**
 * Measurement error and misclassification computations.
 * Implements attenuation effects and power adjustments for unreliable measurements.
 *
 * References:
 * - Hutcheon, J.A., et al. (2010). Random measurement error and regression dilution bias
 * - Brakenhoff, T.B., et al. (2018). Measurement error in medical research
 */

import { normalQuantile } from './statistics';
import { powerTwoSampleT, powerTwoProportions, sampleSizeTwoSampleT } from './power';
import type { Sidedness, OutcomeType, MeasurementErrorOutputs } from '@/types/study';

/**
 * Calculate attenuation factor for continuous outcomes
 * The observed correlation/effect is attenuated by measurement error
 *
 * For a regression coefficient: β_obs = β_true * reliability
 * For Cohen's d: d_obs ≈ d_true * sqrt(reliability)
 *
 * @param reliability - Test-retest reliability (ICC) between 0 and 1
 */
export function attenuationFactor(reliability: number): number {
  if (reliability <= 0) return 0;
  if (reliability >= 1) return 1;

  // For effect sizes, attenuation is approximately sqrt(reliability)
  // This comes from the fact that both groups have measurement error
  return Math.sqrt(reliability);
}

/**
 * Calculate observed effect given true effect and reliability
 */
export function observedEffectContinuous(
  true_effect: number,
  reliability: number
): number {
  return true_effect * attenuationFactor(reliability);
}

/**
 * Calculate true effect needed to observe a given effect with measurement error
 */
export function requiredTrueEffect(
  target_observed_effect: number,
  reliability: number
): number {
  const factor = attenuationFactor(reliability);
  if (factor <= 0) return Infinity;
  return target_observed_effect / factor;
}

/**
 * Calculate misclassification bias for binary outcomes
 *
 * With sensitivity (Se) and specificity (Sp), the observed proportion is:
 * p_obs = p_true * Se + (1 - p_true) * (1 - Sp)
 *
 * @param true_proportion - True event rate
 * @param sensitivity - P(test+ | disease+)
 * @param specificity - P(test- | disease-)
 */
export function observedProportionBinary(
  true_proportion: number,
  sensitivity: number,
  specificity: number
): number {
  return true_proportion * sensitivity + (1 - true_proportion) * (1 - specificity);
}

/**
 * Calculate observed risk difference with misclassification
 * Assumes non-differential misclassification (same Se/Sp in both groups)
 */
export function observedRiskDifference(
  p_control: number,
  p_treatment: number,
  sensitivity: number,
  specificity: number
): number {
  const obs_control = observedProportionBinary(p_control, sensitivity, specificity);
  const obs_treatment = observedProportionBinary(p_treatment, sensitivity, specificity);
  return obs_treatment - obs_control;
}

/**
 * Calculate bias factor for risk difference from misclassification
 * Bias factor = observed effect / true effect
 */
export function misclassificationBiasFactor(
  sensitivity: number,
  specificity: number
): number {
  // For non-differential misclassification:
  // Observed RD = true RD * (Se + Sp - 1)
  return sensitivity + specificity - 1;
}

/**
 * Calculate observed odds ratio with misclassification
 */
export function observedOddsRatio(
  p_control: number,
  p_treatment: number,
  sensitivity: number,
  specificity: number
): number {
  const obs_control = observedProportionBinary(p_control, sensitivity, specificity);
  const obs_treatment = observedProportionBinary(p_treatment, sensitivity, specificity);

  const odds_control = obs_control / (1 - obs_control);
  const odds_treatment = obs_treatment / (1 - obs_treatment);

  return odds_treatment / odds_control;
}

/**
 * Calculate power with measurement error for continuous outcomes
 */
export function powerWithMeasurementError(
  n_per_group: number,
  true_effect: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  reliability: number
): number {
  // The observed effect is attenuated
  const observed_effect = observedEffectContinuous(true_effect, reliability);
  const cohens_d = observed_effect / sd;

  return powerTwoSampleT(n_per_group, cohens_d, alpha, sidedness);
}

/**
 * Calculate power with misclassification for binary outcomes
 */
export function powerWithMisclassification(
  n_per_group: number,
  p_control: number,
  p_treatment: number,
  alpha: number,
  sidedness: Sidedness,
  sensitivity: number,
  specificity: number
): number {
  const obs_control = observedProportionBinary(p_control, sensitivity, specificity);
  const obs_treatment = observedProportionBinary(p_treatment, sensitivity, specificity);

  return powerTwoProportions(n_per_group, obs_control, obs_treatment, alpha, sidedness);
}

/**
 * Calculate required sample size adjustment for measurement error
 */
export function sampleSizeAdjustmentFactor(reliability: number): number {
  const factor = attenuationFactor(reliability);
  if (factor <= 0) return Infinity;
  // Sample size increases inversely with the square of attenuation
  return 1 / (factor * factor);
}

/**
 * Calculate adjusted sample size needed to achieve target power
 * accounting for measurement error
 */
export function adjustedSampleSize(
  power_target: number,
  true_effect: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  reliability: number
): number {
  // First get sample size assuming perfect measurement
  const cohens_d = true_effect / sd;
  const base_n = sampleSizeTwoSampleT(power_target, cohens_d, alpha, sidedness);

  // Adjust for measurement error
  const adjustment = sampleSizeAdjustmentFactor(reliability);
  return Math.ceil(base_n * adjustment);
}

/**
 * Complete measurement error analysis
 */
export function analyzeMeasurementError(
  n_per_group: number,
  true_effect: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  outcome_type: OutcomeType,
  reliability?: number,
  sensitivity?: number,
  specificity?: number,
  baseline_rate?: number,
  treatment_rate?: number
): MeasurementErrorOutputs {
  let observed_effect: number;
  let attenuation_factor: number;
  let power_with_error: number;
  let required_n_adjusted: number;

  if (outcome_type === 'continuous') {
    const rel = reliability ?? 1;
    attenuation_factor = attenuationFactor(rel);
    observed_effect = observedEffectContinuous(true_effect, rel);
    power_with_error = powerWithMeasurementError(
      n_per_group, true_effect, sd, alpha, sidedness, rel
    );
    required_n_adjusted = adjustedSampleSize(
      0.8, true_effect, sd, alpha, sidedness, rel
    );
  } else {
    // Binary outcome
    const se = sensitivity ?? 1;
    const sp = specificity ?? 1;
    const p0 = baseline_rate ?? 0.2;
    const p1 = treatment_rate ?? 0.1;

    attenuation_factor = misclassificationBiasFactor(se, sp);
    const true_rd = p1 - p0;
    observed_effect = observedRiskDifference(p0, p1, se, sp);
    power_with_error = powerWithMisclassification(
      n_per_group, p0, p1, alpha, sidedness, se, sp
    );

    // Adjusted sample size for binary
    const obs_p0 = observedProportionBinary(p0, se, sp);
    const obs_p1 = observedProportionBinary(p1, se, sp);
    const z_alpha = normalQuantile(1 - alpha / 2);
    const z_beta = normalQuantile(0.8);
    const effect = Math.abs(obs_p1 - obs_p0);

    if (effect > 0) {
      const pooled = (obs_p0 + obs_p1) / 2;
      const var_h0 = 2 * pooled * (1 - pooled);
      const var_h1 = obs_p0 * (1 - obs_p0) + obs_p1 * (1 - obs_p1);
      required_n_adjusted = Math.ceil(
        Math.pow(z_alpha * Math.sqrt(var_h0) + z_beta * Math.sqrt(var_h1), 2) /
        Math.pow(effect, 2)
      );
    } else {
      required_n_adjusted = Infinity;
    }
  }

  return {
    observed_effect,
    attenuation_factor,
    power_with_error,
    required_n_adjusted,
  };
}

/**
 * Generate attenuation curve for visualization
 */
export function generateAttenuationCurve(
  reliability_range: number[],
  true_effect: number
): { reliability: number; observed_effect: number; attenuation: number }[] {
  return reliability_range.map(reliability => ({
    reliability,
    observed_effect: observedEffectContinuous(true_effect, reliability),
    attenuation: attenuationFactor(reliability),
  }));
}

/**
 * Generate power vs reliability curve
 */
export function generatePowerReliabilityCurve(
  reliability_range: number[],
  n_per_group: number,
  true_effect: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness
): { reliability: number; power: number }[] {
  return reliability_range.map(reliability => ({
    reliability,
    power: powerWithMeasurementError(
      n_per_group, true_effect, sd, alpha, sidedness, reliability
    ),
  }));
}

/**
 * Generate sensitivity/specificity impact curve for binary outcomes
 */
export function generateMisclassificationCurve(
  classification_range: number[],
  p_control: number,
  p_treatment: number,
  fixed_param: 'sensitivity' | 'specificity',
  fixed_value: number
): { param: number; observed_rd: number; bias_factor: number }[] {
  return classification_range.map(param => {
    const se = fixed_param === 'specificity' ? param : fixed_value;
    const sp = fixed_param === 'sensitivity' ? param : fixed_value;

    return {
      param,
      observed_rd: observedRiskDifference(p_control, p_treatment, se, sp),
      bias_factor: misclassificationBiasFactor(se, sp),
    };
  });
}

/**
 * Generate sample size vs reliability curve
 */
export function generateSampleSizeReliabilityCurve(
  reliability_range: number[],
  power_target: number,
  true_effect: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness
): { reliability: number; sample_size: number }[] {
  return reliability_range.map(reliability => ({
    reliability,
    sample_size: Math.min(
      adjustedSampleSize(power_target, true_effect, sd, alpha, sidedness, reliability),
      10000 // Cap for visualization
    ),
  }));
}
