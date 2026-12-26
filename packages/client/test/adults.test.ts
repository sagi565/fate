import { describe, expect, it } from 'vitest';
import { isAdult } from '../src/core/adults';

describe('adults only', () => {
  const now = new Date(2026, 11, 26); // 26 December 2026
  it('lets in only who is certainly 18', () => {
    expect(isAdult(1990, 5, now)).toBe(true);
    expect(isAdult(2008, 11, now)).toBe(true);
    expect(isAdult(2008, 12, now)).toBe(false); // may be days short, and the day is not asked
    expect(isAdult(2009, 1, now)).toBe(false);
    expect(isAdult(2020, 1, now)).toBe(false);
  });
});
