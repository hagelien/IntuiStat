/**
 * Subgroup analysis computations including winner's curse estimation.
 * Implements simulation-based and analytical approaches for understanding
 * the reliability of subgroup findings.
 *
 * References:
 * - Gelman, A. & Carlin, J. (2014). Beyond Power Calculations
 * - Sun, X., et al. (2012). How to use a subgroup analysis
 */

import { normalCdf, normalQuantile, normalPdf } from './statistics';
import type { CorrectionMethod, SubgroupOutputs } from '@/types/study';
import { bonferroniAlpha, holmThresholds } from './multiplicity';

// Use a seeded random number generator for reproducibility
let seed = 12345;
function seededRandom(): number {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

function resetSeed(newSeed: number = 12345): void {
  seed = newSeed;
}

// Box-Muller transform for normal random variates
function randomNormal(mean: number = 0, sd: number = 1): number {
  const u1 = seededRandom();
  const u2 = seededRandom();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + sd * z;
}

/**
 * Simulate subgroup analysis to estimate key outcomes
 *
 * @param num_subgroups - Number of subgroups tested
 * @param n_per_subgroup - Sample size per subgroup
 * @param true_effect - True overall effect (Cohen's d)
 * @param interaction_sd - SD of true subgroup-specific effects around overall effect
 * @param alpha - Type I error rate
 * @param method - Correction method
 * @param num_simulations - Number of Monte Carlo iterations
 */
export function simulateSubgroupAnalysis(
  num_subgroups: number,
  n_per_subgroup: number,
  true_effect: number,
  interaction_sd: number,
  alpha: number,
  method: CorrectionMethod,
  num_simulations: number = 10000
): SubgroupOutputs {
  resetSeed(42);

  let count_any_significant = 0;
  let count_correct_sign = 0;
  let total_exaggeration = 0;
  let count_significant = 0;

  const se = Math.sqrt(2 / n_per_subgroup); // SE for Cohen's d comparison

  // Get thresholds based on correction method
  let thresholds: number[];
  switch (method) {
    case 'bonferroni':
      thresholds = Array(num_subgroups).fill(bonferroniAlpha(alpha, num_subgroups));
      break;
    case 'holm':
      thresholds = holmThresholds(alpha, num_subgroups);
      break;
    case 'fdr':
      thresholds = Array(num_subgroups).fill(alpha); // Simplified BH
      break;
    default:
      thresholds = Array(num_subgroups).fill(alpha);
  }

  for (let sim = 0; sim < num_simulations; sim++) {
    // Generate true subgroup effects (some variation around overall effect)
    const true_subgroup_effects: number[] = [];
    const observed_effects: number[] = [];
    const p_values: number[] = [];

    for (let i = 0; i < num_subgroups; i++) {
      // True effect for this subgroup
      const true_eff = true_effect + randomNormal(0, interaction_sd);
      true_subgroup_effects.push(true_eff);

      // Observed effect with sampling error
      const observed = true_eff + randomNormal(0, se);
      observed_effects.push(observed);

      // Calculate z-score and p-value (two-sided)
      const z = observed / se;
      const p = 2 * (1 - normalCdf(Math.abs(z)));
      p_values.push(p);
    }

    // Find significant results based on correction method
    const significant: boolean[] = new Array(num_subgroups).fill(false);

    if (method === 'holm') {
      // Sort p-values and apply Holm procedure
      const sorted_indices = Array.from({ length: num_subgroups }, (_, i) => i)
        .sort((a, b) => p_values[a] - p_values[b]);

      for (let i = 0; i < num_subgroups; i++) {
        const idx = sorted_indices[i];
        if (p_values[idx] <= thresholds[i]) {
          significant[idx] = true;
        } else {
          break; // Stop testing once one fails
        }
      }
    } else if (method === 'fdr') {
      // Simplified BH procedure
      const sorted_indices = Array.from({ length: num_subgroups }, (_, i) => i)
        .sort((a, b) => p_values[a] - p_values[b]);

      let max_k = -1;
      for (let i = 0; i < num_subgroups; i++) {
        const threshold = ((i + 1) * alpha) / num_subgroups;
        if (p_values[sorted_indices[i]] <= threshold) {
          max_k = i;
        }
      }

      if (max_k >= 0) {
        for (let i = 0; i <= max_k; i++) {
          significant[sorted_indices[i]] = true;
        }
      }
    } else {
      // None or Bonferroni
      for (let i = 0; i < num_subgroups; i++) {
        significant[i] = p_values[i] <= thresholds[0];
      }
    }

    // Check if any subgroup is significant
    const any_significant = significant.some(s => s);
    if (any_significant) {
      count_any_significant++;
    }

    // Find the "winner" (most significant/extreme result)
    let winner_idx = 0;
    let max_abs_effect = Math.abs(observed_effects[0]);
    for (let i = 1; i < num_subgroups; i++) {
      if (Math.abs(observed_effects[i]) > max_abs_effect) {
        max_abs_effect = Math.abs(observed_effects[i]);
        winner_idx = i;
      }
    }

    // Check winner's curse metrics for significant results
    for (let i = 0; i < num_subgroups; i++) {
      if (significant[i]) {
        count_significant++;

        // Correct sign if observed and true have same sign
        if (Math.sign(observed_effects[i]) === Math.sign(true_subgroup_effects[i]) &&
            true_subgroup_effects[i] !== 0) {
          count_correct_sign++;
        }

        // Exaggeration: |observed| / |true| - 1
        if (Math.abs(true_subgroup_effects[i]) > 0.001) {
          const exag = Math.abs(observed_effects[i]) / Math.abs(true_subgroup_effects[i]) - 1;
          total_exaggeration += Math.max(0, exag);
        }
      }
    }
  }

  const p_any_significant = count_any_significant / num_simulations;
  const p_correct_sign = count_significant > 0 ? count_correct_sign / count_significant : 1;
  const expected_exaggeration = count_significant > 0 ? total_exaggeration / count_significant : 0;

  // Winner's curse factor: expected overestimation of the "best" subgroup
  const winners_curse_factor = 1 + expected_exaggeration;

  return {
    p_any_significant,
    p_correct_sign,
    expected_exaggeration,
    winners_curse_factor,
  };
}

/**
 * Analytical approximation for P(at least one significant)
 * Under the null hypothesis (no true effect in any subgroup)
 */
export function pAnySignificantNull(
  num_subgroups: number,
  alpha: number,
  method: CorrectionMethod
): number {
  switch (method) {
    case 'bonferroni':
      // Upper bound: m * alpha / m = alpha, but more accurate:
      return 1 - Math.pow(1 - alpha / num_subgroups, num_subgroups);
    case 'holm':
      // Holm controls FWER at alpha
      return alpha;
    case 'fdr':
      // FDR doesn't directly control FWER
      return 1 - Math.pow(1 - alpha, num_subgroups);
    default:
      return 1 - Math.pow(1 - alpha, num_subgroups);
  }
}

/**
 * Calculate conditional power for detecting a true subgroup effect
 * given that we're testing multiple subgroups
 */
export function subgroupConditionalPower(
  num_subgroups: number,
  n_per_subgroup: number,
  true_effect: number,
  alpha: number,
  method: CorrectionMethod
): number {
  const se = Math.sqrt(2 / n_per_subgroup);
  let effective_alpha: number;

  switch (method) {
    case 'bonferroni':
      effective_alpha = alpha / num_subgroups;
      break;
    case 'holm':
      // Worst case for Holm is Bonferroni
      effective_alpha = alpha / num_subgroups;
      break;
    case 'fdr':
      // FDR is less stringent
      effective_alpha = alpha;
      break;
    default:
      effective_alpha = alpha;
  }

  const z_alpha = normalQuantile(1 - effective_alpha / 2);
  const ncp = Math.abs(true_effect) / se;

  return 1 - normalCdf(z_alpha - ncp) + normalCdf(-z_alpha - ncp);
}

/**
 * Generate curve showing P(any significant) vs number of subgroups
 */
export function generateSubgroupCurve(
  subgroup_range: number[],
  n_per_subgroup: number,
  true_effect: number,
  interaction_sd: number,
  alpha: number,
  method: CorrectionMethod
): { subgroups: number; p_significant: number; power: number }[] {
  return subgroup_range.map(subgroups => {
    // Use fast analytical approximation for curve generation
    const p_significant = pAnySignificantNull(subgroups, alpha, method);
    const power = subgroupConditionalPower(subgroups, n_per_subgroup, true_effect, alpha, method);

    return { subgroups, p_significant, power };
  });
}

/**
 * Estimate winner's curse magnitude analytically
 * Conditional on significance, the expected effect size is inflated
 *
 * Based on: E[|Z| | |Z| > z_alpha] for the maximum of m normal variates
 */
export function analyticWinnersCurse(
  true_effect: number,
  se: number,
  alpha: number,
  num_subgroups: number = 1
): number {
  if (true_effect === 0) {
    // Under null, conditional on significance
    const z_alpha = normalQuantile(1 - alpha / 2);
    // E[|Z| | |Z| > z_alpha] using Mills ratio approximation
    return se * (normalPdf(z_alpha) / (alpha / 2));
  }

  const ncp = true_effect / se;
  const z_alpha = normalQuantile(1 - alpha / 2);

  // Power of the test
  const power = 1 - normalCdf(z_alpha - ncp) + normalCdf(-z_alpha - ncp);

  if (power < 0.01) {
    // Very low power leads to large inflation
    return Math.abs(true_effect) * 2; // Approximate upper bound
  }

  // Type M error (exaggeration ratio) approximation
  // E[|observed|] / |true| conditional on significance
  // Using truncated normal distribution properties
  const upper_tail = 1 - normalCdf(z_alpha - ncp);
  const lower_tail = normalCdf(-z_alpha - ncp);

  // Expected value in the rejection region
  const expected_upper = ncp + se * normalPdf(z_alpha - ncp) / upper_tail;
  const expected_lower = ncp - se * normalPdf(-z_alpha - ncp) / lower_tail;

  const expected_observed = (upper_tail * expected_upper + lower_tail * Math.abs(expected_lower)) / power;

  return expected_observed * se;
}

/**
 * Generate distribution of subgroup estimates for visualization
 * Returns simulated estimates and true effects for a single scenario
 */
export function simulateSubgroupDistribution(
  num_subgroups: number,
  n_per_subgroup: number,
  true_effect: number,
  interaction_sd: number,
  alpha: number,
  num_simulations: number = 1000
): {
  estimates: number[];
  true_effects: number[];
  significant: boolean[];
  best_idx: number;
} {
  resetSeed(123);

  const se = Math.sqrt(2 / n_per_subgroup);
  const z_alpha = normalQuantile(1 - alpha / 2);

  const estimates: number[] = [];
  const true_effects: number[] = [];
  const significant: boolean[] = [];

  for (let i = 0; i < num_subgroups; i++) {
    const true_eff = true_effect + randomNormal(0, interaction_sd);
    const observed = true_eff + randomNormal(0, se);
    const z = Math.abs(observed) / se;

    estimates.push(observed);
    true_effects.push(true_eff);
    significant.push(z > z_alpha);
  }

  // Find most extreme (winner)
  let best_idx = 0;
  let max_abs = Math.abs(estimates[0]);
  for (let i = 1; i < num_subgroups; i++) {
    if (Math.abs(estimates[i]) > max_abs) {
      max_abs = Math.abs(estimates[i]);
      best_idx = i;
    }
  }

  return { estimates, true_effects, significant, best_idx };
}
