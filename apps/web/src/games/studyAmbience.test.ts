import { describe, expect, it } from 'vitest';
import { computeAmbientGain } from './studyAmbience';

describe('studyAmbience', () => {
  it('maps UI volume percentage to a gentle max gain of 0.32', () => {
    expect(computeAmbientGain(0)).toBe(0);
    expect(computeAmbientGain(50)).toBeCloseTo(0.16);
    expect(computeAmbientGain(100)).toBeCloseTo(0.32);
  });

  it('clamps out-of-range and invalid volume inputs safely', () => {
    expect(computeAmbientGain(-20)).toBe(0);
    expect(computeAmbientGain(250)).toBeCloseTo(0.32);
    expect(computeAmbientGain(Number.NaN)).toBe(0);
  });
});
