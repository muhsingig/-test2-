/**
 * 05 Perpetual calendar — state shared by the DOM controller (sections/calendar.ts) and the scene
 * (scenes/Calendar.ts), plus the calendar arithmetic both read. Pure TS, no DOM: unit tested.
 *
 * The mechanism is modelled on a perpetual calendar's program: every disc position is a function of
 * one integer, the civil day. The date disc has 31 positions and is pushed round one full turn per
 * month (short months skip the missing dates at midnight on the last day); the month disc advances
 * one position when the date disc passes month end; the four-year leap disc and the year discs move
 * with the month disc's January step; the moon disc advances one tooth per day on a 59-tooth wheel
 * (two moons, so half a turn per synodic month).
 */
import { timeline, calendarCopy } from '../content/site';

export interface CalDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

/** mean synodic month (days) */
export const SYNODIC = 29.530588853;
/** a reference new moon: 2000-01-06 18:14 UTC, in days since 1970-01-01 */
export const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14) / 86400000;

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y: number, m: number) =>
  m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;

/** civil day number (days since 1970-01-01), at midnight UTC */
export const dayNumber = (d: CalDate) => Math.round(Date.UTC(d.year, d.month - 1, d.day) / 86400000);

/** age of the moon in days (0 = new, ~14.77 = full) at midnight of `d` */
export function moonAge(d: CalDate): number {
  const a = (dayNumber(d) - NEW_MOON_REF) % SYNODIC;
  return a < 0 ? a + SYNODIC : a;
}

/** fraction of the lunation 0..1 (0 = new, 0.5 = full) */
export const moonPhase = (d: CalDate) => moonAge(d) / SYNODIC;

const PHASES = calendarCopy.moonPhases;
export function moonPhaseName(d: CalDate): string {
  return PHASES[Math.floor(moonPhase(d) * 8 + 0.5) % 8];
}

/** position of the leap disc: 0 = leap year, 1..3 = first, second, third year after it */
export const leapPosition = (y: number) => ((y % 4) + 4) % 4;

/**
 * Cumulative disc positions (steps since the calendar's epoch) for a date. Differences between two
 * dates are how far each disc has been driven; modulo its tooth count is where it reads.
 */
export interface DiscSteps {
  /** 31 positions; one full turn per month */
  date: number;
  /** 12 positions */
  month: number;
  /** 4 positions, one step every January */
  leap: number;
  /** year units, 10 positions */
  units: number;
  /** year tens, 10 positions */
  tens: number;
  /** moon disc angle in radians (continuous; two moons → π per lunation), clockwise travel */
  moon: number;
}

export function discSteps(d: CalDate): DiscSteps {
  const months = d.year * 12 + (d.month - 1);
  return {
    date: months * 31 + (d.day - 1),
    month: months,
    leap: d.year,
    units: d.year,
    tens: Math.floor(d.year / 10),
    moon: (Math.PI * (dayNumber(d) - NEW_MOON_REF)) / SYNODIC,
  };
}

/**
 * How far a disc with `n` positions turns to go from step `a` to step `b`: the shortest run that
 * keeps the right sense of travel, never more than one revolution (a quick-set does not need to
 * show every lap), and a full turn when the disc has been driven whole revolutions.
 */
export function jumpSteps(a: number, b: number, n: number): number {
  const d = b - a;
  if (d === 0) return 0;
  const m = ((Math.abs(d) - 1) % n) + 1;
  return Math.sign(d) * m;
}

/** the same for a continuous angle with period `p` */
export function jumpAngle(a: number, b: number, p: number): number {
  const d = b - a;
  if (Math.abs(d) < 1e-9) return 0;
  const r = Math.abs(d) % p;
  return Math.sign(d) * (r < 1e-9 ? p : r);
}

export const milestoneDate = (i: number): CalDate => {
  const m = timeline[Math.max(0, Math.min(timeline.length - 1, i))];
  return { year: m.year, month: m.month, day: m.day };
};

type Listener = (index: number, prev: number) => void;
const listeners = new Set<Listener>();
let index = 0;

/** the active milestone, set by the section controller, read by the scene */
export const calendarState = {
  get index() {
    return index;
  },
  get date(): CalDate {
    return milestoneDate(index);
  },
  set(i: number) {
    if (i === index) return;
    const prev = index;
    index = i;
    for (const fn of listeners) fn(i, prev);
  },
  on(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
