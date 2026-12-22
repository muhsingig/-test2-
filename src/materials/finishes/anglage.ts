/** Anglage: hand-polished 45° chamfers. Mirror polish, slightly higher reflectance. */
import { float, mix } from 'three/tsl';
import { bevelMask, type N } from './common';

export function anglage(baseRoughness: N, polished = 0.045) {
  const m = bevelMask();
  return { roughness: mix(baseRoughness, float(polished), m), mask: m };
}
