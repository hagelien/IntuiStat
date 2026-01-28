import { describe, it, expect } from 'vitest';
import {
  fwerIndependent,
  effectiveTests,
  fwerWithCorrelation,
  bonferroniAlpha,
  holmThresholds,
  bhThresholds,
  expectedFalsePositives,
  analyzeMultiplicity,
} from '@/lib/compute/multiplicity';

describe('fwerIndependent', () => {
  it('returns alpha for 1 test', () => {
    expect(fwerIndependent(0.05, 1)).toBeCloseTo(0.05, 5);
  });

  it('returns approximately 0.23 for 5 independent tests at alpha = 0.05', () => {
    // 1 - (1 - 0.05)^5 = 1 - 0.9510 = 0.2262
    expect(fwerIndependent(0.05, 5)).toBeCloseTo(0.2262, 3);
  });

  it('returns approximately 0.40 for 10 independent tests at alpha = 0.05', () => {
    // 1 - (1 - 0.05)^10 = 1 - 0.5987 = 0.4013
    expect(fwerIndependent(0.05, 10)).toBeCloseTo(0.4013, 3);
  });

  it('approaches 1 for many tests', () => {
    expect(fwerIndependent(0.05, 100)).toBeGreaterThan(0.99);
  });

  it('increases with number of tests', () => {
    const fwer_5 = fwerIndependent(0.05, 5);
    const fwer_10 = fwerIndependent(0.05, 10);
    const fwer_20 = fwerIndependent(0.05, 20);

    expect(fwer_10).toBeGreaterThan(fwer_5);
    expect(fwer_20).toBeGreaterThan(fwer_10);
  });
});

describe('effectiveTests', () => {
  it('returns original count when correlation is 0', () => {
    expect(effectiveTests(10, 0)).toBe(10);
  });

  it('returns 1 when correlation is 1', () => {
    expect(effectiveTests(10, 1)).toBe(1);
  });

  it('returns intermediate value for moderate correlation', () => {
    const eff = effectiveTests(10, 0.5);
    expect(eff).toBeGreaterThan(1);
    expect(eff).toBeLessThan(10);
  });

  it('decreases with increasing correlation', () => {
    const eff_03 = effectiveTests(10, 0.3);
    const eff_05 = effectiveTests(10, 0.5);
    const eff_07 = effectiveTests(10, 0.7);

    expect(eff_05).toBeLessThan(eff_03);
    expect(eff_07).toBeLessThan(eff_05);
  });
});

describe('fwerWithCorrelation', () => {
  it('equals fwerIndependent when correlation is 0', () => {
    const fwer_ind = fwerIndependent(0.05, 10);
    const fwer_corr = fwerWithCorrelation(0.05, 10, 0);

    expect(fwer_corr).toBeCloseTo(fwer_ind, 5);
  });

  it('returns lower FWER with positive correlation', () => {
    const fwer_0 = fwerWithCorrelation(0.05, 10, 0);
    const fwer_05 = fwerWithCorrelation(0.05, 10, 0.5);

    expect(fwer_05).toBeLessThan(fwer_0);
  });
});

describe('bonferroniAlpha', () => {
  it('divides alpha by number of tests', () => {
    expect(bonferroniAlpha(0.05, 5)).toBeCloseTo(0.01, 5);
    expect(bonferroniAlpha(0.05, 10)).toBeCloseTo(0.005, 5);
    expect(bonferroniAlpha(0.05, 20)).toBeCloseTo(0.0025, 5);
  });

  it('returns alpha for 1 test', () => {
    expect(bonferroniAlpha(0.05, 1)).toBe(0.05);
  });
});

describe('holmThresholds', () => {
  it('returns array of correct length', () => {
    const thresholds = holmThresholds(0.05, 5);
    expect(thresholds.length).toBe(5);
  });

  it('has Bonferroni threshold as first element', () => {
    const thresholds = holmThresholds(0.05, 5);
    expect(thresholds[0]).toBeCloseTo(0.01, 5); // 0.05/5
  });

  it('has alpha as last element', () => {
    const thresholds = holmThresholds(0.05, 5);
    expect(thresholds[4]).toBeCloseTo(0.05, 5);
  });

  it('is monotonically increasing', () => {
    const thresholds = holmThresholds(0.05, 5);
    for (let i = 1; i < thresholds.length; i++) {
      expect(thresholds[i]).toBeGreaterThan(thresholds[i - 1]);
    }
  });
});

describe('bhThresholds', () => {
  it('returns array of correct length', () => {
    const thresholds = bhThresholds(0.05, 5);
    expect(thresholds.length).toBe(5);
  });

  it('is monotonically increasing', () => {
    const thresholds = bhThresholds(0.05, 5);
    for (let i = 1; i < thresholds.length; i++) {
      expect(thresholds[i]).toBeGreaterThan(thresholds[i - 1]);
    }
  });

  it('has FDR level as last element', () => {
    const thresholds = bhThresholds(0.05, 5);
    expect(thresholds[4]).toBeCloseTo(0.05, 5); // 5 * 0.05 / 5
  });

  it('has correct formula values', () => {
    const thresholds = bhThresholds(0.05, 5);
    expect(thresholds[0]).toBeCloseTo(0.01, 5); // 1 * 0.05 / 5
    expect(thresholds[1]).toBeCloseTo(0.02, 5); // 2 * 0.05 / 5
    expect(thresholds[2]).toBeCloseTo(0.03, 5); // 3 * 0.05 / 5
  });
});

describe('expectedFalsePositives', () => {
  it('returns alpha * m under complete null', () => {
    expect(expectedFalsePositives(0.05, 10)).toBeCloseTo(0.5, 5);
    expect(expectedFalsePositives(0.05, 20)).toBeCloseTo(1.0, 5);
  });

  it('uses true null count when provided', () => {
    expect(expectedFalsePositives(0.05, 10, 5)).toBeCloseTo(0.25, 5);
  });
});

describe('analyzeMultiplicity', () => {
  it('returns correct structure', () => {
    const result = analyzeMultiplicity(0.05, 10, 'none');

    expect(result).toHaveProperty('fwer');
    expect(result).toHaveProperty('expected_false_positives');
    expect(result).toHaveProperty('fdr_approx');
  });

  it('returns lower FWER with Bonferroni correction', () => {
    const none = analyzeMultiplicity(0.05, 10, 'none');
    const bonf = analyzeMultiplicity(0.05, 10, 'bonferroni');

    expect(bonf.fwer).toBeLessThan(none.fwer);
  });

  it('Holm controls FWER at alpha', () => {
    const holm = analyzeMultiplicity(0.05, 10, 'holm');
    expect(holm.fwer).toBeCloseTo(0.05, 2);
  });

  it('returns corrected alpha for correction methods', () => {
    const bonf = analyzeMultiplicity(0.05, 10, 'bonferroni');
    expect(bonf.corrected_alpha).toBeCloseTo(0.005, 5);
  });

  it('includes effective tests when correlation provided', () => {
    const result = analyzeMultiplicity(0.05, 10, 'none', 0.5);
    expect(result.effective_tests).toBeDefined();
    expect(result.effective_tests).toBeLessThan(10);
  });
});
