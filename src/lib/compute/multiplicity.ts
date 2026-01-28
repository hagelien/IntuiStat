/**
 * Multiple comparisons and multiplicity correction computations.
 * Implements FWER control methods and FDR approximations.
 *
 * References:
 * - Bonferroni, C.E. (1936). Teoria statistica delle classi
 * - Holm, S. (1979). A simple sequentially rejective multiple test procedure
 * - Benjamini, Y. & Hochberg, Y. (1995). Controlling the false discovery rate
 */

import { normalCdf, normalQuantile, normalPdf } from './statistics';
import type { CorrectionMethod, MultiplicityOutputs } from '@/types/study';

/**
 * Calculate Family-Wise Error Rate (FWER) under independence
 * P(at least one false positive) = 1 - (1 - alpha)^m
 */
export function fwerIndependent(alpha: number, num_tests: number): number {
  return 1 - Math.pow(1 - alpha, num_tests);
}

/**
 * Calculate effective number of independent tests given correlation
 * Approximation based on eigenvalue approach
 * When correlation is high, effective tests is lower
 */
export function effectiveTests(
  num_tests: number,
  correlation: number
): number {
  if (correlation <= 0) return num_tests;
  if (correlation >= 1) return 1;

  // Li & Ji (2005) approximation for effective number of tests
  // m_eff ≈ 1 + (m-1) * (1 - corr^2)
  // This is a simplification; more accurate would use full correlation matrix
  const m_eff = 1 + (num_tests - 1) * (1 - Math.pow(correlation, 2));
  return Math.max(1, m_eff);
}

/**
 * Calculate FWER with correlation adjustment
 */
export function fwerWithCorrelation(
  alpha: number,
  num_tests: number,
  correlation: number
): number {
  const m_eff = effectiveTests(num_tests, correlation);
  return fwerIndependent(alpha, m_eff);
}

/**
 * Calculate Bonferroni-corrected alpha threshold
 */
export function bonferroniAlpha(alpha: number, num_tests: number): number {
  return alpha / num_tests;
}

/**
 * Calculate Holm-Bonferroni adjusted thresholds
 * Returns array of thresholds for ordered p-values
 */
export function holmThresholds(alpha: number, num_tests: number): number[] {
  const thresholds: number[] = [];
  for (let i = 0; i < num_tests; i++) {
    // For the i-th smallest p-value, threshold is alpha / (m - i)
    thresholds.push(alpha / (num_tests - i));
  }
  return thresholds;
}

/**
 * Calculate Benjamini-Hochberg FDR thresholds
 * For controlling false discovery rate at level q
 */
export function bhThresholds(fdr_level: number, num_tests: number): number[] {
  const thresholds: number[] = [];
  for (let i = 0; i < num_tests; i++) {
    // For the i-th ordered p-value, threshold is (i+1) * q / m
    thresholds.push(((i + 1) * fdr_level) / num_tests);
  }
  return thresholds;
}

/**
 * Expected number of false positives under null
 */
export function expectedFalsePositives(
  alpha: number,
  num_tests: number,
  num_true_nulls?: number
): number {
  // If all tests are null hypotheses
  const true_nulls = num_true_nulls ?? num_tests;
  return alpha * true_nulls;
}

/**
 * Approximate False Discovery Proportion under complete null
 * FDP = E[V/R | R > 0] where V = false positives, R = total rejections
 */
export function approximateFDR(
  alpha: number,
  num_tests: number,
  power: number = 0.5,
  proportion_true_nulls: number = 1.0
): number {
  const num_true_nulls = num_tests * proportion_true_nulls;
  const num_alternatives = num_tests - num_true_nulls;

  // Expected false positives
  const expected_V = alpha * num_true_nulls;

  // Expected true positives
  const expected_S = power * num_alternatives;

  // Expected total rejections
  const expected_R = expected_V + expected_S;

  if (expected_R <= 0) return 0;

  // FDR ≈ E[V] / E[R] (approximation)
  return expected_V / expected_R;
}

/**
 * Calculate corrected alpha for target FWER
 */
export function alphaForTargetFWER(
  target_fwer: number,
  num_tests: number,
  method: CorrectionMethod,
  correlation: number = 0
): number {
  if (method === 'none') {
    return target_fwer;
  }

  const m_eff = correlation > 0 ? effectiveTests(num_tests, correlation) : num_tests;

  if (method === 'bonferroni') {
    return target_fwer / m_eff;
  }

  // For Holm and FDR, the per-test alpha is approximately Bonferroni
  // (actual implementation differs in how thresholds are applied)
  return target_fwer / m_eff;
}

/**
 * Complete multiplicity analysis
 */
export function analyzeMultiplicity(
  alpha: number,
  num_tests: number,
  method: CorrectionMethod,
  correlation: number = 0,
  power: number = 0.5,
  proportion_true_nulls: number = 1.0
): MultiplicityOutputs {
  const m_eff = effectiveTests(num_tests, correlation);

  let fwer: number;
  let corrected_alpha: number | undefined;

  switch (method) {
    case 'none':
      fwer = fwerWithCorrelation(alpha, num_tests, correlation);
      break;
    case 'bonferroni':
      corrected_alpha = bonferroniAlpha(alpha, num_tests);
      fwer = fwerWithCorrelation(corrected_alpha, num_tests, correlation);
      break;
    case 'holm':
      corrected_alpha = bonferroniAlpha(alpha, num_tests); // Initial threshold
      // Holm controls FWER at alpha level
      fwer = alpha;
      break;
    case 'fdr':
      corrected_alpha = alpha; // FDR level
      // FWER is not directly controlled by FDR methods
      fwer = fwerWithCorrelation(alpha, num_tests, correlation);
      break;
    default:
      fwer = fwerWithCorrelation(alpha, num_tests, correlation);
  }

  const expected_false_positives = expectedFalsePositives(
    method === 'none' ? alpha : (corrected_alpha ?? alpha),
    num_tests,
    Math.round(num_tests * proportion_true_nulls)
  );

  const fdr_approx = approximateFDR(
    method === 'none' ? alpha : (corrected_alpha ?? alpha),
    num_tests,
    power,
    proportion_true_nulls
  );

  return {
    fwer,
    expected_false_positives,
    fdr_approx,
    corrected_alpha,
    effective_tests: m_eff,
  };
}

/**
 * Generate FWER curve data for plotting
 */
export function generateFWERCurve(
  test_range: number[],
  alpha: number,
  method: CorrectionMethod,
  correlation: number = 0
): { tests: number; fwer: number }[] {
  return test_range.map(tests => {
    const result = analyzeMultiplicity(alpha, tests, method, correlation);
    return { tests, fwer: result.fwer };
  });
}

/**
 * Compare multiple correction methods
 */
export function compareCorrections(
  test_range: number[],
  alpha: number,
  correlation: number = 0
): {
  tests: number;
  none: number;
  bonferroni: number;
  holm: number;
  fdr: number;
}[] {
  return test_range.map(tests => ({
    tests,
    none: analyzeMultiplicity(alpha, tests, 'none', correlation).fwer,
    bonferroni: analyzeMultiplicity(alpha, tests, 'bonferroni', correlation).fwer,
    holm: analyzeMultiplicity(alpha, tests, 'holm', correlation).fwer,
    fdr: analyzeMultiplicity(alpha, tests, 'fdr', correlation).fwer,
  }));
}

/**
 * Calculate expected false positive counts for plotting
 */
export function generateFalsePositiveCurve(
  test_range: number[],
  alpha: number,
  method: CorrectionMethod
): { tests: number; expected_fp: number }[] {
  return test_range.map(tests => {
    const result = analyzeMultiplicity(alpha, tests, method);
    return { tests, expected_fp: result.expected_false_positives };
  });
}
