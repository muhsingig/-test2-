/**
 * The only renderer. WebGPU first; three's WebGPURenderer falls back to its WebGL2 backend when
 * WebGPU is unavailable. If neither initialises, the caller shows the static fallback.
 * `?backend=webgl` forces WebGL2 (used to verify both paths).
 */
import { WebGPURenderer, NeutralToneMapping } from 'three/webgpu';
import { store } from './store';

export async function createRenderer(canvas: HTMLCanvasElement): Promise<WebGPURenderer> {
  // asked here rather than left to three, which logs a warning when it has to fall back
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  const forceWebGL =
    new URLSearchParams(location.search).get('backend') === 'webgl' ||
    !gpu ||
    !(await gpu.requestAdapter().catch(() => null));
  const renderer = new WebGPURenderer({
    canvas,
    antialias: store.get('tier') !== 'low',
    forceWebGL,
    alpha: false,
  });
  await renderer.init();
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  store.set('backend', backend);
  document.documentElement.dataset.backend = backend;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  return renderer;
}
