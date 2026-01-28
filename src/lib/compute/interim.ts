/**
 * Interim analysis and optional stopping computations.
 * Implements alpha spending functions and group sequential boundaries.
 *
 * References:
 * - Lan, K.K.G. & DeMets, D.L. (1983). Discrete sequential boundaries
 * - O'Brien, P.C. & Fleming, T.R. (1979). Multiple testing procedure
 * - Pocock, S.J. (1977). Group sequential methods in clinical trials
 */

import { normalCdf, normalQuantile } from './statistics';
import type { InterimAnalysisOutputs } from '@/types/study';

/**
 * Type I error inflation from naive repeated testing
 * If we test at alpha after each look, the actual Type I error is higher
 *
 * @param num_looks - Number of times we "peek" at the data
 * @param alpha - Nominal alpha level used at each look
 */
export function naiveAlphaInflation(num_looks: number, alpha: number): number {
  // Under the null, each test has P(reject) = alpha
  // With independent looks (which they're not, but approximation)
  // The actual inflation is computed via simulation or numerical integration

  // For correlated looks with information fractions t_1, ..., t_k,
  // we use the recursive boundary crossing probability

  // Simplified approximation assuming equal spacing
  // Based on simulation studies showing roughly:
  // P(ever reject) ≈ alpha * (1 + 0.5 * sqrt(num_looks))
  // This is a rough approximation; more accurate would use numerical integration

  if (num_looks <= 1) return alpha;

  // More accurate approximation using Armitage et al. results
  // For independent looks: 1 - (1-alpha)^k, but looks are correlated
  // Approximate inflation factor based on typical patterns:
  const inflation_factors: { [key: number]: number } = {
    2: 1.08,
    3: 1.14,
    4: 1.18,
    5: 1.22,
    6: 1.25,
    7: 1.27,
    8: 1.29,
    9: 1.31,
    10: 1.32,
  };

  const factor = inflation_factors[num_looks] ?? (1 + 0.1 * Math.log(num_looks));
  return Math.min(alpha * factor, 1);
}

/**
 * Calculate naive Type I error from peeking without adjustment
 * More accurate calculation using recursive integration approximation
 */
export function naiveType1Error(
  num_looks: number,
  alpha: number,
  information_fractions?: number[]
): number {
  if (num_looks <= 1) return alpha;

  // Default to equally spaced looks
  const fractions = information_fractions ??
    Array.from({ length: num_looks }, (_, i) => (i + 1) / num_looks);

  // Use simulation-based estimate
  return simulateNaiveType1Error(num_looks, alpha, fractions);
}

/**
 * Simulate naive Type I error rate
 */
function simulateNaiveType1Error(
  num_looks: number,
  alpha: number,
  fractions: number[],
  num_sims: number = 50000
): number {
  const z_crit = normalQuantile(1 - alpha / 2);
  let rejections = 0;

  // Simple PRNG for simulation
  let seed = 42;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  const boxMuller = () => {
    const u1 = random();
    const u2 = random();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  for (let sim = 0; sim < num_sims; sim++) {
    // Generate Brownian motion at look times (under null)
    let rejected = false;
    let cumSum = 0;

    for (let k = 0; k < num_looks; k++) {
      const t = fractions[k];
      const prev_t = k > 0 ? fractions[k - 1] : 0;

      // Increment of standard Brownian motion
      cumSum += boxMuller() * Math.sqrt(t - prev_t);

      // Z-statistic at look k is B(t)/sqrt(t)
      const z = cumSum / Math.sqrt(t);

      if (Math.abs(z) > z_crit) {
        rejected = true;
        break;
      }
    }

    if (rejected) rejections++;
  }

  return rejections / num_sims;
}

/**
 * O'Brien-Fleming spending function
 * Preserves most alpha for the final analysis
 */
export function obfSpending(alpha: number, t: number): number {
  // alpha(t) = 2 - 2 * Phi(z_alpha/2 / sqrt(t))
  const z = normalQuantile(1 - alpha / 2);
  return 2 * (1 - normalCdf(z / Math.sqrt(t)));
}

/**
 * Pocock spending function
 * Spends alpha more evenly across looks
 */
export function pocockSpending(alpha: number, t: number): number {
  return alpha * Math.log(1 + (Math.E - 1) * t);
}

/**
 * Lan-DeMets alpha spending based on information fraction
 * @param alpha - Overall Type I error to spend
 * @param t - Information fraction (0 to 1)
 * @param type - 'obf' for O'Brien-Fleming-like or 'pocock' for Pocock-like
 */
export function alphaSpending(
  alpha: number,
  t: number,
  type: 'obf' | 'pocock' = 'obf'
): number {
  if (t <= 0) return 0;
  if (t >= 1) return alpha;

  return type === 'obf' ? obfSpending(alpha, t) : pocockSpending(alpha, t);
}

/**
 * Calculate critical boundaries for group sequential design
 * Returns Z-score boundaries at each look
 */
export function calculateBoundaries(
  num_looks: number,
  alpha: number,
  spending_type: 'obf' | 'pocock' = 'obf',
  information_fractions?: number[]
): number[] {
  const fractions = information_fractions ??
    Array.from({ length: num_looks }, (_, i) => (i + 1) / num_looks);

  const boundaries: number[] = [];
  let cumulative_alpha = 0;

  for (let k = 0; k < num_looks; k++) {
    const t = fractions[k];
    const spent_alpha = alphaSpending(alpha, t, spending_type);
    const incremental_alpha = spent_alpha - cumulative_alpha;
    cumulative_alpha = spent_alpha;

    // Convert incremental alpha to Z boundary
    // This is an approximation; exact calculation requires recursive integration
    const z_boundary = normalQuantile(1 - incremental_alpha / 2);
    boundaries.push(z_boundary);
  }

  // Adjust final boundary to ensure overall alpha is exactly controlled
  // This is simplified; proper implementation uses numerical search
  boundaries[boundaries.length - 1] = normalQuantile(1 - alpha / 2);

  return boundaries;
}

/**
 * Calculate Pocock boundaries (constant boundary)
 */
export function pocockBoundaries(
  num_looks: number,
  alpha: number
): number[] {
  // Pocock's method uses the same critical value at each look
  // The constant c is found numerically to control overall alpha

  // Approximate values from tables:
  const constants: { [key: number]: number } = {
    1: 1.96,
    2: 2.178,
    3: 2.289,
    4: 2.361,
    5: 2.413,
    6: 2.453,
    7: 2.485,
    8: 2.512,
    9: 2.535,
    10: 2.555,
  };

  // Adjust for different alpha levels (these are for alpha = 0.05)
  const base_constant = constants[num_looks] ?? (1.96 + 0.15 * Math.log(num_looks));
  const alpha_adjustment = Math.sqrt(0.05 / alpha);

  const boundary = base_constant * Math.sqrt(alpha_adjustment);
  return Array(num_looks).fill(boundary);
}

/**
 * Calculate O'Brien-Fleming boundaries
 */
export function obfBoundaries(
  num_looks: number,
  alpha: number,
  information_fractions?: number[]
): number[] {
  const fractions = information_fractions ??
    Array.from({ length: num_looks }, (_, i) => (i + 1) / num_looks);

  // O'Brien-Fleming boundary at look k: c / sqrt(t_k)
  // where c ≈ z_alpha/2 (slightly adjusted for multiple looks)

  // Approximate adjustment factor
  const adjustment: { [key: number]: number } = {
    1: 1.0,
    2: 1.01,
    3: 1.02,
    4: 1.02,
    5: 1.03,
  };

  const adj = adjustment[num_looks] ?? 1.03;
  const base = normalQuantile(1 - alpha / 2) * adj;

  return fractions.map(t => base / Math.sqrt(t));
}

/**
 * Calculate expected sample size under alternative hypothesis
 * Using approximate formulas
 */
export function expectedSampleSize(
  max_n: number,
  effect_size: number,
  sd: number,
  alpha: number,
  num_looks: number,
  boundaries: number[],
  information_fractions?: number[]
): number {
  const fractions = information_fractions ??
    Array.from({ length: num_looks }, (_, i) => (i + 1) / num_looks);

  // Under H1, there's a probability of stopping early
  // E[N] = sum over k of P(stop at k) * n_k

  const z_effect = Math.abs(effect_size) / sd;

  let expected_n = 0;
  let prob_continue = 1;

  for (let k = 0; k < num_looks; k++) {
    const t = fractions[k];
    const n_k = max_n * t;
    const se_k = sd * Math.sqrt(2 / n_k);
    const z_stat_mean = Math.abs(effect_size) / se_k;
    const boundary = boundaries[k];

    // P(cross boundary at look k | haven't stopped yet)
    // Approximation using normal distribution
    const p_cross = 1 - normalCdf(boundary - z_stat_mean) + normalCdf(-boundary - z_stat_mean);
    const p_stop_at_k = prob_continue * p_cross;

    expected_n += p_stop_at_k * n_k;
    prob_continue *= (1 - p_cross);
  }

  // Add probability of reaching final look
  expected_n += prob_continue * max_n;

  return expected_n;
}

/**
 * Complete interim analysis computations
 */
export function analyzeInterimDesign(
  num_looks: number,
  alpha: number,
  spending_type: 'obf' | 'pocock' | 'naive' = 'obf',
  max_n?: number,
  effect_size?: number,
  sd?: number
): InterimAnalysisOutputs {
  const fractions = Array.from({ length: num_looks }, (_, i) => (i + 1) / num_looks);

  // Type I error with naive repeated testing
  const type1_error_naive = naiveType1Error(num_looks, alpha, fractions);

  // Calculate alpha inflation
  const alpha_inflation = type1_error_naive - alpha;

  // Get adjusted thresholds
  let adjusted_thresholds: number[];
  if (spending_type === 'naive') {
    adjusted_thresholds = Array(num_looks).fill(normalQuantile(1 - alpha / 2));
  } else if (spending_type === 'obf') {
    adjusted_thresholds = obfBoundaries(num_looks, alpha, fractions);
  } else {
    adjusted_thresholds = pocockBoundaries(num_looks, alpha);
  }

  // Expected sample size (if parameters provided)
  let expected_sample_size = max_n ?? 100;
  if (max_n && effect_size && sd) {
    expected_sample_size = expectedSampleSize(
      max_n, effect_size, sd, alpha, num_looks, adjusted_thresholds, fractions
    );
  }

  return {
    alpha_inflation,
    adjusted_thresholds,
    expected_sample_size,
    type1_error_naive,
  };
}

/**
 * Generate alpha inflation curve for visualization
 */
export function generateAlphaInflationCurve(
  look_range: number[],
  alpha: number
): { looks: number; naive_error: number; controlled_error: number }[] {
  return look_range.map(looks => ({
    looks,
    naive_error: naiveType1Error(looks, alpha),
    controlled_error: alpha, // With proper spending, error stays at alpha
  }));
}

/**
 * Generate boundary visualization data
 */
export function generateBoundaryData(
  num_looks: number,
  alpha: number
): {
  look: number;
  fraction: number;
  obf: number;
  pocock: number;
  naive: number;
}[] {
  const fractions = Array.from({ length: num_looks }, (_, i) => (i + 1) / num_looks);
  const obf = obfBoundaries(num_looks, alpha, fractions);
  const pocock = pocockBoundaries(num_looks, alpha);
  const naive_boundary = normalQuantile(1 - alpha / 2);

  return fractions.map((fraction, i) => ({
    look: i + 1,
    fraction,
    obf: obf[i],
    pocock: pocock[i],
    naive: naive_boundary,
  }));
}
