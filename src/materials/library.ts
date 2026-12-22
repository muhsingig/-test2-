/** Shared material instances. Owned by the world; modules must not dispose these. */
import type { Material } from 'three/webgpu';
import type { TierSettings } from '../core/tier';
import { rhodium } from './rhodium';
import { gilt, steel } from './gilt';
import { ruby, simplifyRuby } from './ruby';
import { bluedSteel } from './bluedSteel';
import { lume } from './lume';

export function createLibrary(settings: TierSettings, lightsOut: { value: number }) {
  const lib = {
    cotes: rhodium('cotes'),
    perlage: rhodium('perlage'),
    grained: rhodium('grained'),
    gilt: gilt(),
    giltDark: gilt(0xa8843a),
    steel: steel(),
    steelSatin: steel(0.28),
    ruby: ruby({ transmission: settings.transmission, dispersion: settings.dispersion }),
    blued: bluedSteel(),
    lume: lume(lightsOut),
    /** the tier only ever goes down at runtime */
    setTier(s: TierSettings) {
      if (!s.transmission && lib.ruby.transmission > 0) simplifyRuby(lib.ruby);
    },
    dispose() {
      for (const v of Object.values(lib))
        if (v && typeof (v as Material).dispose === 'function') (v as Material).dispose();
    },
  };
  return lib;
}

export type MaterialLibrary = ReturnType<typeof createLibrary>;
