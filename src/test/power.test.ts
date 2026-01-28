import { describe, it, expect } from 'vitest';
import {
  powerTwoSampleT,
  powerTwoProportions,
  sampleSizeTwoSampleT,
  sampleSizeTwoProportions,
  mdeFromPower,
  expectedCIWidth,
  designEffect,
  effectiveSampleSize,
  criticalZ,
} from '@/lib/compute/power';

describe('criticalZ', () => {
  it('returns 1.96 for two-sided alpha = 0.05', () => {
    expect(criticalZ(0.05, 'two_sided')).toBeCloseTo(1.96, 2);
  });

  it('returns 1.645 for one-sided alpha = 0.05', () => {
    expect(criticalZ(0.05, 'one_sided')).toBeCloseTo(1.645, 2);
  });

  it('returns 2.576 for two-sided alpha = 0.01', () => {
    expect(criticalZ(0.01, 'two_sided')).toBeCloseTo(2.576, 2);
  });
});

describe('powerTwoSampleT', () => {
  it('returns higher power with larger sample size', () => {
    const power_n50 = powerTwoSampleT(50, 0.5, 0.05, 'two_sided');
    const power_n100 = powerTwoSampleT(100, 0.5, 0.05, 'two_sided');
    const power_n200 = powerTwoSampleT(200, 0.5, 0.05, 'two_sided');

    expect(power_n100).toBeGreaterThan(power_n50);
    expect(power_n200).toBeGreaterThan(power_n100);
  });

  it('returns higher power with larger effect size', () => {
    const power_d03 = powerTwoSampleT(100, 0.3, 0.05, 'two_sided');
    const power_d05 = powerTwoSampleT(100, 0.5, 0.05, 'two_sided');
    const power_d08 = powerTwoSampleT(100, 0.8, 0.05, 'two_sided');

    expect(power_d05).toBeGreaterThan(power_d03);
    expect(power_d08).toBeGreaterThan(power_d05);
  });

  it('returns higher power with higher alpha', () => {
    const power_001 = powerTwoSampleT(100, 0.5, 0.01, 'two_sided');
    const power_005 = powerTwoSampleT(100, 0.5, 0.05, 'two_sided');
    const power_010 = powerTwoSampleT(100, 0.5, 0.10, 'two_sided');

    expect(power_005).toBeGreaterThan(power_001);
    expect(power_010).toBeGreaterThan(power_005);
  });

  it('returns higher power for one-sided vs two-sided', () => {
    const power_two = powerTwoSampleT(100, 0.5, 0.05, 'two_sided');
    const power_one = powerTwoSampleT(100, 0.5, 0.05, 'one_sided');

    expect(power_one).toBeGreaterThan(power_two);
  });

  it('returns approximately 80% power for standard scenario', () => {
    // n=64 per group, d=0.5, alpha=0.05 two-sided should give ~80% power
    const power = powerTwoSampleT(64, 0.5, 0.05, 'two_sided');
    expect(power).toBeCloseTo(0.80, 1);
  });

  it('returns alpha when effect size is 0', () => {
    const power = powerTwoSampleT(100, 0, 0.05, 'two_sided');
    expect(power).toBeCloseTo(0.05, 2);
  });

  it('returns bounded values between 0 and 1', () => {
    const power = powerTwoSampleT(1000, 1.0, 0.05, 'two_sided');
    expect(power).toBeGreaterThanOrEqual(0);
    expect(power).toBeLessThanOrEqual(1);
  });
});

describe('powerTwoProportions', () => {
  it('returns higher power for larger differences', () => {
    const power_small = powerTwoProportions(100, 0.2, 0.15, 0.05, 'two_sided');
    const power_large = powerTwoProportions(100, 0.2, 0.10, 0.05, 'two_sided');

    expect(power_large).toBeGreaterThan(power_small);
  });

  it('returns alpha when proportions are equal', () => {
    const power = powerTwoProportions(100, 0.2, 0.2, 0.05, 'two_sided');
    expect(power).toBeCloseTo(0.05, 2);
  });

  it('returns higher power with larger sample size', () => {
    const power_n50 = powerTwoProportions(50, 0.2, 0.1, 0.05, 'two_sided');
    const power_n100 = powerTwoProportions(100, 0.2, 0.1, 0.05, 'two_sided');

    expect(power_n100).toBeGreaterThan(power_n50);
  });
});

describe('sampleSizeTwoSampleT', () => {
  it('returns larger N for smaller effect sizes', () => {
    const n_d03 = sampleSizeTwoSampleT(0.8, 0.3, 0.05, 'two_sided');
    const n_d05 = sampleSizeTwoSampleT(0.8, 0.5, 0.05, 'two_sided');
    const n_d08 = sampleSizeTwoSampleT(0.8, 0.8, 0.05, 'two_sided');

    expect(n_d03).toBeGreaterThan(n_d05);
    expect(n_d05).toBeGreaterThan(n_d08);
  });

  it('returns larger N for higher power', () => {
    const n_70 = sampleSizeTwoSampleT(0.7, 0.5, 0.05, 'two_sided');
    const n_80 = sampleSizeTwoSampleT(0.8, 0.5, 0.05, 'two_sided');
    const n_90 = sampleSizeTwoSampleT(0.9, 0.5, 0.05, 'two_sided');

    expect(n_80).toBeGreaterThan(n_70);
    expect(n_90).toBeGreaterThan(n_80);
  });

  it('returns larger N for lower alpha', () => {
    const n_01 = sampleSizeTwoSampleT(0.8, 0.5, 0.01, 'two_sided');
    const n_05 = sampleSizeTwoSampleT(0.8, 0.5, 0.05, 'two_sided');

    expect(n_01).toBeGreaterThan(n_05);
  });

  it('returns approximately 64 per group for d=0.5, alpha=0.05, power=0.80', () => {
    const n = sampleSizeTwoSampleT(0.8, 0.5, 0.05, 'two_sided');
    expect(n).toBeCloseTo(64, -1); // Within 10
  });

  it('returns Infinity for zero effect size', () => {
    const n = sampleSizeTwoSampleT(0.8, 0, 0.05, 'two_sided');
    expect(n).toBe(Infinity);
  });
});

describe('sampleSizeTwoProportions', () => {
  it('returns larger N for smaller differences', () => {
    const n_small = sampleSizeTwoProportions(0.8, 0.2, 0.15, 0.05, 'two_sided');
    const n_large = sampleSizeTwoProportions(0.8, 0.2, 0.10, 0.05, 'two_sided');

    expect(n_small).toBeGreaterThan(n_large);
  });

  it('returns Infinity for equal proportions', () => {
    const n = sampleSizeTwoProportions(0.8, 0.2, 0.2, 0.05, 'two_sided');
    expect(n).toBe(Infinity);
  });
});

describe('mdeFromPower', () => {
  it('returns smaller MDE with larger sample size', () => {
    const mde_n50 = mdeFromPower(50, 0.8, 0.05, 'two_sided');
    const mde_n100 = mdeFromPower(100, 0.8, 0.05, 'two_sided');
    const mde_n200 = mdeFromPower(200, 0.8, 0.05, 'two_sided');

    expect(mde_n100).toBeLessThan(mde_n50);
    expect(mde_n200).toBeLessThan(mde_n100);
  });

  it('returns approximately 0.5 for n=64, power=0.8, alpha=0.05', () => {
    const mde = mdeFromPower(64, 0.8, 0.05, 'two_sided');
    expect(mde).toBeCloseTo(0.5, 1);
  });
});

describe('expectedCIWidth', () => {
  it('returns smaller CI with larger sample size', () => {
    const ci_n50 = expectedCIWidth(50, 1, 0.05);
    const ci_n100 = expectedCIWidth(100, 1, 0.05);
    const ci_n200 = expectedCIWidth(200, 1, 0.05);

    expect(ci_n100).toBeLessThan(ci_n50);
    expect(ci_n200).toBeLessThan(ci_n100);
  });

  it('returns larger CI with larger SD', () => {
    const ci_sd1 = expectedCIWidth(100, 1, 0.05);
    const ci_sd2 = expectedCIWidth(100, 2, 0.05);

    expect(ci_sd2).toBeGreaterThan(ci_sd1);
    expect(ci_sd2).toBeCloseTo(ci_sd1 * 2, 2);
  });
});

describe('designEffect', () => {
  it('returns 1 for cluster size of 1', () => {
    expect(designEffect(1, 0.05)).toBe(1);
  });

  it('returns 1 for ICC of 0', () => {
    expect(designEffect(20, 0)).toBe(1);
  });

  it('returns correct value for typical scenario', () => {
    // DE = 1 + (m-1) * ICC
    // For m=20, ICC=0.05: DE = 1 + 19 * 0.05 = 1.95
    expect(designEffect(20, 0.05)).toBeCloseTo(1.95, 3);
  });

  it('increases with larger cluster size', () => {
    const de_10 = designEffect(10, 0.05);
    const de_20 = designEffect(20, 0.05);
    const de_50 = designEffect(50, 0.05);

    expect(de_20).toBeGreaterThan(de_10);
    expect(de_50).toBeGreaterThan(de_20);
  });

  it('increases with larger ICC', () => {
    const de_01 = designEffect(20, 0.01);
    const de_05 = designEffect(20, 0.05);
    const de_10 = designEffect(20, 0.10);

    expect(de_05).toBeGreaterThan(de_01);
    expect(de_10).toBeGreaterThan(de_05);
  });
});

describe('effectiveSampleSize', () => {
  it('returns n_total when DE = 1', () => {
    const eff_n = effectiveSampleSize(100, 1, 0);
    expect(eff_n).toBe(100);
  });

  it('returns n_total / DE', () => {
    // For m=20, ICC=0.05: DE = 1.95
    const eff_n = effectiveSampleSize(195, 20, 0.05);
    expect(eff_n).toBeCloseTo(100, 0);
  });
});
