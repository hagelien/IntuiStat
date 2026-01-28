/**
 * Power analysis computations for study design.
 * Implements standard formulas for power, sample size, and effect size calculations.
 *
 * References:
 * - Lehr's formula for sample size approximation
 * - Cohen's effect size conventions
 * - Lachin, J.M. (1981). Introduction to sample size determination
 */

import { normalCdf, normalQuantile } from './statistics';
import type { Sidedness, OutcomeType, PowerAnalysisOutputs } from '@/types/study';

/**
 * Calculate the critical Z value for a given alpha and sidedness
 */
export function criticalZ(alpha: number, sidedness: Sidedness): number {
  if (sidedness === 'two_sided') {
    return normalQuantile(1 - alpha / 2);
  }
  return normalQuantile(1 - alpha);
}

/**
 * Calculate power for a two-sample t-test (continuous outcome)
 * Uses normal approximation which is accurate for n > 30 per group
 *
 * @param n_per_group - Sample size per group
 * @param effect_size - Standardized effect size (Cohen's d)
 * @param alpha - Type I error rate
 * @param sidedness - One-sided or two-sided test
 * @param allocation_ratio - Ratio of treatment to control (default 1)
 */
export function powerTwoSampleT(
  n_per_group: number,
  effect_size: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1
): number {
  if (n_per_group <= 0 || effect_size === 0) return alpha; // No power beyond alpha if no effect or no sample

  const z_alpha = criticalZ(alpha, sidedness);

  // Effective sample size accounting for unequal allocation
  // Formula: n_eff = n1 * n2 / (n1 + n2) * 4 for optimal calculation
  // With allocation ratio r = n1/n2, effective multiplier is 4*r/(1+r)^2
  const r = allocation_ratio;
  const variance_factor = (1 + r) / r; // Variance inflation for unequal groups

  // Standard error of difference in means
  // SE = sqrt(sigma^2/n1 + sigma^2/n2) = sigma * sqrt((1 + 1/r)/n_treatment)
  const se = Math.sqrt(variance_factor / n_per_group);

  // Non-centrality parameter: delta / SE
  const ncp = Math.abs(effect_size) / se;

  if (sidedness === 'two_sided') {
    // Power = P(Z > z_alpha - ncp) + P(Z < -z_alpha - ncp)
    const power = 1 - normalCdf(z_alpha - ncp) + normalCdf(-z_alpha - ncp);
    return Math.min(Math.max(power, 0), 1);
  } else {
    // One-sided: Power = P(Z > z_alpha - ncp) if effect is in expected direction
    return 1 - normalCdf(z_alpha - ncp);
  }
}

/**
 * Calculate power for two-proportion test (binary outcome)
 *
 * @param n_per_group - Sample size per group
 * @param p1 - Event rate in control group
 * @param p2 - Event rate in treatment group
 * @param alpha - Type I error rate
 * @param sidedness - One-sided or two-sided test
 */
export function powerTwoProportions(
  n_per_group: number,
  p1: number,
  p2: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1
): number {
  if (n_per_group <= 0) return alpha;
  if (p1 === p2) return alpha;

  const z_alpha = criticalZ(alpha, sidedness);
  const r = allocation_ratio;

  // Pooled proportion under H0
  const p_pooled = (p1 + r * p2) / (1 + r);

  // Variance under H0 (for critical value calculation)
  const var_h0 = p_pooled * (1 - p_pooled) * (1 + 1/r) / n_per_group;

  // Variance under H1 (for power calculation)
  const var_h1 = (p1 * (1 - p1) + p2 * (1 - p2) / r) / n_per_group;

  const effect = Math.abs(p2 - p1);

  // Non-centrality parameter
  const ncp = effect / Math.sqrt(var_h1);
  const threshold = z_alpha * Math.sqrt(var_h0 / var_h1);

  if (sidedness === 'two_sided') {
    return 1 - normalCdf(threshold - ncp) + normalCdf(-threshold - ncp);
  } else {
    return 1 - normalCdf(threshold - ncp);
  }
}

/**
 * Calculate required sample size per group for continuous outcome
 *
 * @param power_target - Desired power (e.g., 0.8)
 * @param effect_size - Standardized effect size (Cohen's d)
 * @param alpha - Type I error rate
 * @param sidedness - One-sided or two-sided test
 * @param allocation_ratio - Ratio of treatment to control
 */
export function sampleSizeTwoSampleT(
  power_target: number,
  effect_size: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1
): number {
  if (effect_size === 0 || power_target <= alpha || power_target >= 1) return Infinity;

  const z_alpha = criticalZ(alpha, sidedness);
  const z_beta = normalQuantile(power_target);
  const r = allocation_ratio;

  // Sample size formula:
  // n = (z_alpha + z_beta)^2 * (1 + 1/r) / d^2
  // where d is Cohen's d
  const variance_factor = (1 + r) / r;
  const n = Math.pow(z_alpha + z_beta, 2) * variance_factor / Math.pow(effect_size, 2);

  return Math.ceil(n);
}

/**
 * Calculate required sample size per group for binary outcome
 */
export function sampleSizeTwoProportions(
  power_target: number,
  p1: number,
  p2: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1
): number {
  if (p1 === p2 || power_target <= alpha || power_target >= 1) return Infinity;

  const z_alpha = criticalZ(alpha, sidedness);
  const z_beta = normalQuantile(power_target);
  const r = allocation_ratio;

  const effect = Math.abs(p2 - p1);
  const p_pooled = (p1 + r * p2) / (1 + r);

  // Fleiss formula with continuity correction option
  const var_h0 = p_pooled * (1 - p_pooled) * (1 + 1/r);
  const var_h1 = p1 * (1 - p1) + p2 * (1 - p2) / r;

  const n = Math.pow(z_alpha * Math.sqrt(var_h0) + z_beta * Math.sqrt(var_h1), 2) / Math.pow(effect, 2);

  return Math.ceil(n);
}

/**
 * Calculate Minimum Detectable Effect (MDE) given sample size and power
 */
export function mdeFromPower(
  n_per_group: number,
  power_target: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1
): number {
  if (n_per_group <= 0 || power_target <= alpha || power_target >= 1) return Infinity;

  const z_alpha = criticalZ(alpha, sidedness);
  const z_beta = normalQuantile(power_target);
  const r = allocation_ratio;

  const variance_factor = (1 + r) / r;
  const mde = (z_alpha + z_beta) * Math.sqrt(variance_factor / n_per_group);

  return mde;
}

/**
 * Calculate expected confidence interval width
 * For a two-sample comparison with pooled variance estimate
 */
export function expectedCIWidth(
  n_per_group: number,
  sd: number,
  alpha: number,
  allocation_ratio: number = 1
): number {
  if (n_per_group <= 2) return Infinity;

  const z_alpha = normalQuantile(1 - alpha / 2);
  const r = allocation_ratio;

  // SE of difference = sqrt(sd^2/n1 + sd^2/n2) = sd * sqrt((1 + r)/(r*n))
  const se = sd * Math.sqrt((1 + r) / (r * n_per_group));

  return 2 * z_alpha * se;
}

/**
 * Calculate design effect for cluster randomized trials
 * DE = 1 + (m - 1) * ICC where m is average cluster size
 */
export function designEffect(cluster_size: number, icc: number): number {
  return 1 + (cluster_size - 1) * icc;
}

/**
 * Calculate effective sample size accounting for clustering
 */
export function effectiveSampleSize(
  n_total: number,
  cluster_size: number,
  icc: number
): number {
  const de = designEffect(cluster_size, icc);
  return n_total / de;
}

/**
 * Complete power analysis for continuous outcomes
 */
export function powerAnalysisContinuous(
  n_per_group: number,
  effect_size: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1,
  cluster_size?: number,
  icc?: number
): PowerAnalysisOutputs {
  let effective_n = n_per_group;
  let de: number | undefined;

  // Adjust for clustering if applicable
  if (cluster_size && icc && cluster_size > 1 && icc > 0) {
    de = designEffect(cluster_size, icc);
    effective_n = n_per_group / de;
  }

  // Cohen's d from raw effect and SD
  const cohens_d = effect_size / sd;

  const power = powerTwoSampleT(effective_n, cohens_d, alpha, sidedness, allocation_ratio);
  const mde = mdeFromPower(effective_n, 0.8, alpha, sidedness, allocation_ratio) * sd;
  const ci_width = expectedCIWidth(effective_n, sd, alpha, allocation_ratio);

  return {
    power,
    beta: 1 - power,
    mde,
    ci_width,
    effective_n: de ? effective_n : undefined,
    design_effect: de,
  };
}

/**
 * Complete power analysis for binary outcomes
 */
export function powerAnalysisBinary(
  n_per_group: number,
  baseline_rate: number,
  treatment_rate: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1,
  cluster_size?: number,
  icc?: number
): PowerAnalysisOutputs {
  let effective_n = n_per_group;
  let de: number | undefined;

  // Adjust for clustering
  if (cluster_size && icc && cluster_size > 1 && icc > 0) {
    de = designEffect(cluster_size, icc);
    effective_n = n_per_group / de;
  }

  const power = powerTwoProportions(
    effective_n,
    baseline_rate,
    treatment_rate,
    alpha,
    sidedness,
    allocation_ratio
  );

  // MDE for binary: solve for treatment rate given power = 0.8
  // This is approximate; use bisection for accuracy
  const mde = findBinaryMDE(effective_n, baseline_rate, alpha, sidedness, 0.8, allocation_ratio);

  // CI width for proportion difference
  const p1 = baseline_rate;
  const p2 = treatment_rate;
  const se = Math.sqrt(
    (p1 * (1 - p1) + p2 * (1 - p2) / allocation_ratio) / effective_n
  );
  const ci_width = 2 * normalQuantile(1 - alpha / 2) * se;

  return {
    power,
    beta: 1 - power,
    mde,
    ci_width,
    effective_n: de ? effective_n : undefined,
    design_effect: de,
  };
}

/**
 * Find MDE for binary outcome using bisection
 */
function findBinaryMDE(
  n_per_group: number,
  baseline_rate: number,
  alpha: number,
  sidedness: Sidedness,
  power_target: number,
  allocation_ratio: number
): number {
  // Search for the effect size that gives target power
  let low = 0;
  let high = Math.min(baseline_rate, 1 - baseline_rate); // Max possible change

  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    const treatment_rate = baseline_rate - mid; // Assuming reduction

    if (treatment_rate <= 0 || treatment_rate >= 1) {
      high = mid;
      continue;
    }

    const power = powerTwoProportions(
      n_per_group,
      baseline_rate,
      treatment_rate,
      alpha,
      sidedness,
      allocation_ratio
    );

    if (Math.abs(power - power_target) < 0.001) {
      return mid;
    }

    if (power < power_target) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
}

/**
 * Solve for required sample size given target power
 */
export function solveForSampleSize(
  power_target: number,
  effect_size: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  outcome_type: OutcomeType,
  allocation_ratio: number = 1,
  baseline_rate?: number,
  treatment_rate?: number
): number {
  if (outcome_type === 'continuous') {
    const cohens_d = effect_size / sd;
    return sampleSizeTwoSampleT(power_target, cohens_d, alpha, sidedness, allocation_ratio);
  } else {
    if (baseline_rate === undefined || treatment_rate === undefined) {
      return Infinity;
    }
    return sampleSizeTwoProportions(
      power_target,
      baseline_rate,
      treatment_rate,
      alpha,
      sidedness,
      allocation_ratio
    );
  }
}

/**
 * Generate power curve data for plotting
 */
export function generatePowerCurve(
  n_range: number[],
  effect_size: number,
  sd: number,
  alpha: number,
  sidedness: Sidedness,
  outcome_type: OutcomeType,
  allocation_ratio: number = 1,
  baseline_rate?: number,
  treatment_rate?: number
): { n: number; power: number }[] {
  return n_range.map(n => {
    let power: number;

    if (outcome_type === 'continuous') {
      const cohens_d = effect_size / sd;
      power = powerTwoSampleT(n, cohens_d, alpha, sidedness, allocation_ratio);
    } else {
      power = powerTwoProportions(
        n,
        baseline_rate!,
        treatment_rate!,
        alpha,
        sidedness,
        allocation_ratio
      );
    }

    return { n, power };
  });
}

/**
 * Generate MDE curve data for plotting
 */
export function generateMDECurve(
  n_range: number[],
  power_target: number,
  alpha: number,
  sidedness: Sidedness,
  allocation_ratio: number = 1
): { n: number; mde: number }[] {
  return n_range.map(n => ({
    n,
    mde: mdeFromPower(n, power_target, alpha, sidedness, allocation_ratio),
  }));
}

/**
 * Generate CI width curve data for plotting
 */
export function generateCIWidthCurve(
  n_range: number[],
  sd: number,
  alpha: number,
  allocation_ratio: number = 1
): { n: number; ci_width: number }[] {
  return n_range.map(n => ({
    n,
    ci_width: expectedCIWidth(n, sd, alpha, allocation_ratio),
  }));
}
