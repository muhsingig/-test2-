import type * as THREE from 'three/webgpu';
import type { Tier } from '../core/store';
import type { TierSettings } from '../core/tier';
import type { MaterialLibrary } from '../materials/library';

/** A DOM element's box in world units (1 unit = 1 CSS px at z = 0), centred. */
export interface Anchor {
  x: number;
  y: number;
  w: number;
  h: number;
  /** fraction of the viewport height the element currently covers (0 = off screen) */
  visible: number;
}

export interface WorldContext {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  materials: MaterialLibrary;
  tier: Tier;
  settings: TierSettings;
  /** viewport in CSS px */
  width: number;
  height: number;
  anchor(el: Element | null): Anchor | null;
  /** ask the post chain to focus at a camera-space distance; the highest weight wins this frame */
  requestFocus(distance: number, focalLength: number, bokeh: number, weight: number): void;
  keyLight: THREE.SpotLight;
  /**
   * a second lamp, off unless a module sets it this frame. Modules never add lights of their own: a new
   * light in the scene recompiles every material
   */
  fillLight: THREE.SpotLight;
  /** 0 = studio lit, 1 = lights out (lume only) */
  lightsOut: { value: number };
}

export interface SceneModule {
  id: string;
  mount(ctx: WorldContext): Promise<void> | void;
  update(ctx: WorldContext, dt: number, time: number): void;
  /** dispose every geometry, material and texture this module created */
  unmount(ctx: WorldContext): void;
  onResize?(ctx: WorldContext): void;
}
