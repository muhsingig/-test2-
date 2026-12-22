import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The tier monitor only needs a location, a visible document and the store. */
async function monitor(search = '') {
  vi.resetModules();
  vi.stubGlobal('location', { search });
  vi.stubGlobal('document', { hidden: false });
  const { store } = await import('../../src/core/store');
  const { TierMonitor } = await import('../../src/core/tier');
  store.set('tier', 'high');
  const m = new TierMonitor();
  /** seconds of drawing at a steady frame time until a new tier is asked for */
  const run = (dt: number, limit = 10, busy = false) => {
    for (let t = dt; t < limit; t += dt) {
      const tier = m.frame(dt, busy);
      if (tier) return { tier, after: t };
    }
    return null;
  };
  return { m, run };
}

describe('performance tiers', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('a machine that draws ten frames a second is on the lightest tier within about two seconds', async () => {
    const { run } = await monitor();
    const r = run(0.1);
    expect(r?.tier).toBe('low');
    expect(r?.after).toBeLessThan(2.2);
  });

  it('a slightly slow machine goes one step down', async () => {
    const { run } = await monitor();
    expect(run(1 / 40)?.tier).toBe('mid');
  });

  it('a fast machine keeps the high tier, and is judged in about a second', async () => {
    const { m, run } = await monitor();
    expect(m.settled).toBe(false);
    expect(run(1 / 60)).toBeNull();
    expect(m.settled).toBe(true);
  });

  it('a laptop that throttles itself later drops to the lightest tier, even while a section compiles', async () => {
    const { run } = await monitor();
    expect(run(1 / 60)).toBeNull();
    const r = run(0.085, 10, true);
    expect(r?.tier).toBe('low');
    expect(r?.after).toBeLessThan(3);
  });

  it('compiling a section on a healthy machine does not cost it the high tier', async () => {
    const { run } = await monitor();
    expect(run(1 / 60)).toBeNull();
    expect(run(0.045, 10, true)).toBeNull();
  });

  it('a tier chosen in the address is never changed', async () => {
    const { m, run } = await monitor('?tier=high');
    expect(m.settled).toBe(true);
    expect(run(0.1)).toBeNull();
  });
});
