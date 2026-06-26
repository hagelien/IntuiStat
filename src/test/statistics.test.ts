import { describe, it, expect } from 'vitest';
import {
  normalCdf,
  normalQuantile,
  normalPdf,
  lnGamma,
  gamma,
  binomial,
  chiSquareCdf,
} from '@/lib/compute/statistics';

describe('normalCdf', () => {
  it('returns 0.5 for x = 0', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 5);
  });

  it('returns approximately 0.841 for x = 1 (one SD)', () => {
    expect(normalCdf(1)).toBeCloseTo(0.8413, 3);
  });

  it('returns approximately 0.159 for x = -1', () => {
    expect(normalCdf(-1)).toBeCloseTo(0.1587, 3);
  });

  it('returns approximately 0.975 for x = 1.96', () => {
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
  });

  it('returns approximately 0.025 for x = -1.96', () => {
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });

  it('returns close to 1 for large positive x', () => {
    expect(normalCdf(5)).toBeGreaterThan(0.9999);
  });

  it('returns close to 0 for large negative x', () => {
    expect(normalCdf(-5)).toBeLessThan(0.0001);
  });
});

describe('normalQuantile', () => {
  it('returns 0 for p = 0.5', () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 5);
  });

  it('returns approximately 1.96 for p = 0.975', () => {
    expect(normalQuantile(0.975)).toBeCloseTo(1.96, 2);
  });

  it('returns approximately -1.96 for p = 0.025', () => {
    expect(normalQuantile(0.025)).toBeCloseTo(-1.96, 2);
  });

  it('returns approximately 1 for p = 0.8413', () => {
    expect(normalQuantile(0.8413)).toBeCloseTo(1, 1);
  });

  it('is the inverse of normalCdf', () => {
    const x = 1.5;
    expect(normalQuantile(normalCdf(x))).toBeCloseTo(x, 3);
  });

  it('returns -Infinity for p = 0', () => {
    expect(normalQuantile(0)).toBe(-Infinity);
  });

  it('returns Infinity for p = 1', () => {
    expect(normalQuantile(1)).toBe(Infinity);
  });
});

describe('normalPdf', () => {
  it('returns maximum at x = 0', () => {
    const pdf_at_0 = normalPdf(0);
    expect(pdf_at_0).toBeCloseTo(0.3989, 3); // 1/sqrt(2*pi)
    expect(normalPdf(0.5)).toBeLessThan(pdf_at_0);
    expect(normalPdf(-0.5)).toBeLessThan(pdf_at_0);
  });

  it('is symmetric around 0', () => {
    expect(normalPdf(1)).toBeCloseTo(normalPdf(-1), 10);
    expect(normalPdf(2)).toBeCloseTo(normalPdf(-2), 10);
  });
});

describe('lnGamma', () => {
  it('returns 0 for x = 1', () => {
    expect(lnGamma(1)).toBeCloseTo(0, 5);
  });

  it('returns 0 for x = 2', () => {
    expect(lnGamma(2)).toBeCloseTo(0, 5);
  });

  it('returns ln(2) for x = 3', () => {
    expect(lnGamma(3)).toBeCloseTo(Math.log(2), 3);
  });

  it('returns ln(6) for x = 4', () => {
    expect(lnGamma(4)).toBeCloseTo(Math.log(6), 3);
  });

  it('returns ln(24) for x = 5', () => {
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 3);
  });
});

describe('gamma', () => {
  it('returns 1 for x = 1', () => {
    expect(gamma(1)).toBeCloseTo(1, 5);
  });

  it('returns 1 for x = 2', () => {
    expect(gamma(2)).toBeCloseTo(1, 5);
  });

  it('returns 2 for x = 3', () => {
    expect(gamma(3)).toBeCloseTo(2, 3);
  });

  it('returns 6 for x = 4', () => {
    expect(gamma(4)).toBeCloseTo(6, 3);
  });
});

describe('binomial', () => {
  it('returns 1 for (n, 0) and (n, n)', () => {
    expect(binomial(5, 0)).toBeCloseTo(1, 5);
    expect(binomial(5, 5)).toBeCloseTo(1, 5);
    expect(binomial(10, 0)).toBeCloseTo(1, 5);
    expect(binomial(10, 10)).toBeCloseTo(1, 5);
  });

  it('returns n for (n, 1)', () => {
    expect(binomial(5, 1)).toBeCloseTo(5, 3);
    expect(binomial(10, 1)).toBeCloseTo(10, 3);
  });

  it('returns correct values for small cases', () => {
    expect(binomial(4, 2)).toBeCloseTo(6, 3);
    expect(binomial(5, 2)).toBeCloseTo(10, 3);
    expect(binomial(6, 3)).toBeCloseTo(20, 3);
  });

  it('is symmetric', () => {
    expect(binomial(10, 3)).toBeCloseTo(binomial(10, 7), 3);
    expect(binomial(8, 2)).toBeCloseTo(binomial(8, 6), 3);
  });

  it('returns 0 for invalid k', () => {
    expect(binomial(5, -1)).toBe(0);
    expect(binomial(5, 6)).toBe(0);
  });
});

describe('chiSquareCdf', () => {
  it('returns 0 for negative x', () => {
    expect(chiSquareCdf(-1, 3)).toBe(0);
  });

  it('returns 0 for x = 0', () => {
    expect(chiSquareCdf(0, 1)).toBeCloseTo(0, 5);
  });

  // The standard 0.95 chi-square critical values must map back to 0.95
  it('returns 0.95 at the df=1 critical value (3.841)', () => {
    expect(chiSquareCdf(3.841, 1)).toBeCloseTo(0.95, 3);
  });

  it('returns 0.95 at the df=3 critical value (7.815)', () => {
    expect(chiSquareCdf(7.815, 3)).toBeCloseTo(0.95, 3);
  });

  it('returns 0.95 at the df=5 critical value (11.07)', () => {
    expect(chiSquareCdf(11.07, 5)).toBeCloseTo(0.95, 3);
  });

  // For df = 2 the CDF has the closed form 1 - exp(-x/2)
  it('matches the closed form 1 - exp(-x/2) for df = 2', () => {
    expect(chiSquareCdf(2, 2)).toBeCloseTo(1 - Math.exp(-1), 4);
    expect(chiSquareCdf(5, 2)).toBeCloseTo(1 - Math.exp(-2.5), 4);
  });
});
