/**
 * The only three eases of the site.
 *  - detent:  a part drops into a notch — quick approach, small overshoot, lock.
 *  - ratchet: a tooth is pushed over the click — slow build, snap, tiny recoil.
 *  - settle:  a spring coming to rest — overshoot and two damped returns.
 */
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

export const detent = CustomEase.create('detent', 'M0,0 C0.2,0 0.32,1.09 0.52,1.06 0.66,1.04 0.78,0.995 1,1');
export const ratchet = CustomEase.create(
  'ratchet',
  'M0,0 C0.3,0 0.48,0.18 0.62,0.5 0.7,0.7 0.74,1.04 0.8,1.04 0.86,1.04 0.9,0.99 1,1',
);
export const settle = CustomEase.create(
  'settle',
  'M0,0 C0.14,0 0.2,1.12 0.38,1.12 0.52,1.12 0.56,0.96 0.68,0.96 0.78,0.96 0.82,1.015 0.9,1.01 0.95,1.005 0.97,1 1,1',
);

export const EASE = { detent: 'detent', ratchet: 'ratchet', settle: 'settle' } as const;
