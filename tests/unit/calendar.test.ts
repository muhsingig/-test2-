import { describe, expect, it } from 'vitest';
import {
  SYNODIC,
  daysInMonth,
  discSteps,
  isLeap,
  jumpAngle,
  jumpSteps,
  leapPosition,
  moonAge,
  moonPhaseName,
} from '../../src/sections/calendarState';

describe('perpetual calendar', () => {
  it('knows the Gregorian leap rule', () => {
    expect(isLeap(2024)).toBe(true);
    expect(isLeap(2026)).toBe(false);
    expect(isLeap(1900)).toBe(false);
    expect(isLeap(2000)).toBe(true);
    expect(leapPosition(2024)).toBe(0);
    expect(leapPosition(2014)).toBe(2);
  });

  it('has the right month lengths', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(2022, 4)).toBe(30);
    expect(daysInMonth(2022, 12)).toBe(31);
  });

  it('drives the date disc one turn per month, skipping missing dates at month end', () => {
    // 30 April → 1 May: the disc is pushed through 31 to 1 (two positions)
    const a = discSteps({ year: 2022, month: 4, day: 30 });
    const b = discSteps({ year: 2022, month: 5, day: 1 });
    expect(b.date - a.date).toBe(2);
    expect(b.month - a.month).toBe(1);
    // 28 February 2023 → 1 March: four positions (29, 30, 31, 1)
    const c = discSteps({ year: 2023, month: 2, day: 28 });
    const d = discSteps({ year: 2023, month: 3, day: 1 });
    expect(d.date - c.date).toBe(4);
    // the reading position is always day - 1
    expect(((b.date % 31) + 31) % 31).toBe(0);
  });

  it('steps year discs and the leap disc in January', () => {
    const a = discSteps({ year: 2019, month: 12, day: 31 });
    const b = discSteps({ year: 2020, month: 1, day: 1 });
    expect(b.units - a.units).toBe(1);
    expect(b.tens - a.tens).toBe(1);
    expect(b.leap % 4).toBe(0);
  });

  it('computes the moon from the synodic month', () => {
    // full moon 23 May 2024 13:53 UTC, new moon 8 April 2024 18:21 UTC
    expect(moonPhaseName({ year: 2024, month: 5, day: 23 })).toBe('full moon');
    expect(moonAge({ year: 2024, month: 4, day: 9 })).toBeLessThan(1);
    // the disc turns half a revolution per lunation
    const a = discSteps({ year: 2024, month: 1, day: 1 }).moon;
    const b = discSteps({ year: 2024, month: 1, day: 31 }).moon;
    expect(b - a).toBeCloseTo((Math.PI * 30) / SYNODIC, 9);
  });

  it('keeps quick-set jumps within one revolution and in the right sense', () => {
    expect(jumpSteps(0, 0, 31)).toBe(0);
    expect(jumpSteps(3, 5, 31)).toBe(2);
    expect(jumpSteps(5, 3, 31)).toBe(-2);
    expect(jumpSteps(0, 31, 31)).toBe(31);
    expect(jumpSteps(0, 40, 31)).toBe(9);
    expect(jumpSteps(0, 10, 10)).toBe(10);
    expect(jumpAngle(0, Math.PI * 2.5, Math.PI)).toBeCloseTo(Math.PI / 2);
    expect(jumpAngle(1, 0, Math.PI)).toBeCloseTo(-1);
  });
});
