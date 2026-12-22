/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The world: the only Scene, the page-space camera, the studio light and the TSL post chain.
 * Scene modules are code-split and mounted as their section approaches.
 */
import {
  Color,
  PCFShadowMap,
  PerspectiveCamera,
  RenderPipeline,
  RenderTarget,
  Scene,
  SpotLight,
  type Mesh,
  Object3D,
  HalfFloatType,
  type WebGPURenderer,
} from 'three/webgpu';
import {
  convertToTexture,
  float,
  hash,
  mix,
  pass,
  renderOutput,
  screenSize,
  screenUV,
  smoothstep,
  texture,
  time,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { createRenderer } from './renderer';
import { breathe } from './breathe';
import { createStudioEnvironment } from './environment';
import { initialTier, TIERS, TierMonitor } from './tier';
import { store, type Tier } from './store';
import { loop } from './loop';
import { router } from './router';
import { createLibrary } from '../materials/library';
import { loupe } from '../ui/Loupe';
import type { Anchor, SceneModule, WorldContext } from '../scenes/types';

interface ModuleDef {
  id: string;
  route: 'home' | 'calibre';
  anchor: string;
  load: () => Promise<{ default: () => SceneModule }>;
  /** mount during the loader (counts towards real loading progress) */
  eager?: boolean;
}

const MODULES: ModuleDef[] = [
  {
    id: 'movement',
    route: 'home',
    anchor: '[data-anchor="hero"]',
    load: () => import('../scenes/Exploded'),
    eager: true,
  },
  {
    id: 'gear-train',
    route: 'home',
    anchor: '[data-anchor="gear-train"]',
    load: () => import('../scenes/GearTrain'),
  },
  {
    id: 'calendar',
    route: 'home',
    anchor: '[data-anchor="calendar"]',
    load: () => import('../scenes/Calendar'),
  },
  {
    id: 'parts-tray',
    route: 'home',
    anchor: '[data-anchor="tray"]',
    load: () => import('../scenes/PartsTray'),
  },
  {
    id: 'calibre',
    route: 'calibre',
    anchor: '[data-anchor="calibre-hero"]',
    load: () => import('../scenes/CalibreSheet'),
  },
];

interface Slot {
  def: ModuleDef;
  mod: SceneModule | null;
  loading: Promise<void> | null;
  key: string;
  /** the objects this module added to the scene, so it can be parked off its route */
  roots: Object3D[];
  parked: boolean;
}

const FOV = 24;
/** brightest linear value that reaches bloom and depth of field */
const MAX_HIGHLIGHT = 3;

export async function startWorld(o: { onProgress: (p: number, status?: string) => void }) {
  const canvas = document.getElementById('world') as HTMLCanvasElement;
  store.set('tier', initialTier());
  const renderer: WebGPURenderer = await createRenderer(canvas);
  o.onProgress(0.15, `Renderer: ${store.get('backend') === 'webgpu' ? 'WebGPU' : 'WebGL 2'}`);

  let tier: Tier = store.get('tier');
  let settings = TIERS[tier];
  const scene = new Scene();
  scene.background = new Color(0x0a0a0b);
  await breathe();
  const env = createStudioEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 1;
  await breathe();
  const camera = new PerspectiveCamera(FOV, 1, 10, 9000);
  const lightsOut = { value: 0 };

  // the single raking key light
  const keyLight = new SpotLight(0xfff3e4, 9, 0, Math.PI / 7, 0.6, 0);
  const keyTarget = new Object3D();
  scene.add(keyLight, keyTarget);
  keyLight.target = keyTarget;
  const applyShadows = () => {
    if (keyLight.castShadow && !settings.shadows) {
      // stepping down to a tier without shadows: switching them off would recompile every material at
      // once (seconds, on a machine that is already struggling), so they fade out and are not redrawn
      keyLight.shadow.intensity = 0;
      keyLight.shadow.autoUpdate = false;
      return;
    }
    renderer.shadowMap.enabled = settings.shadows > 0;
    renderer.shadowMap.type = PCFShadowMap;
    keyLight.castShadow = settings.shadows > 0;
    keyLight.shadow.mapSize.set(settings.shadows || 512, settings.shadows || 512);
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 1.5;
    keyLight.shadow.camera.near = 400;
    keyLight.shadow.camera.far = 6000;
  };
  applyShadows();

  // a second lamp for modules that need one; always in the scene so the light count never changes
  const fillLight = new SpotLight(0xffe7c2, 0, 0, Math.PI / 5, 0.9, 0);
  scene.add(fillLight, fillLight.target);

  const materials = createLibrary(settings, lightsOut);

  // ── post chain ─────────────────────────────────────────────────────────────────────
  const uFocus = uniform(2000);
  const uFocal = uniform(400);
  const uBokeh = uniform(1.4);
  const uLoupeC = uniform(vec2(0.5, 0.5));
  const uLoupeR = uniform(0.1);
  const uLoupeAmt = uniform(0);
  const uAspect = uniform(1);
  const uLights = uniform(0);
  const loupeRT = new RenderTarget(256, 256, { type: HalfFloatType });
  const loupeCam = new PerspectiveCamera(FOV, 1, 10, 9000);
  let pipeline: RenderPipeline;
  let scenePass: any;

  const buildPipeline = () => {
    pipeline?.dispose();
    scenePass?.dispose();
    pipeline = new RenderPipeline(renderer);
    scenePass = pass(scene, camera);
    const col: any = scenePass.getTextureNode('output');
    let img: any = col;
    if (settings.dof || settings.bloom) {
      // cap speculars (keeping their hue) so one hot pixel cannot become a glowing disc of bokeh
      const peak = col.r.max(col.g).max(col.b).max(1e-4);
      const src: any = convertToTexture(vec4(col.rgb.max(0).mul(float(MAX_HIGHLIGHT).div(peak).min(1)), 1));
      img = src;
      if (settings.dof) img = dof(src, scenePass.getViewZNode(), uFocus, uFocal, uBokeh);
      if (settings.bloom) img = img.add(bloom(src, 0.13, 0.3, 0.95));
    }
    // loupe: a second, zoomed, sharp render composited inside the circle
    const d = screenUV.sub(uLoupeC).mul(vec2(uAspect, 1));
    const dist = d.length();
    const inside = smoothstep(uLoupeR, uLoupeR.sub(0.0025), dist).mul(uLoupeAmt);
    const luv = d.div(uLoupeR.mul(2)).add(0.5);
    const lv: any = texture(loupeRT.texture, vec2(luv.x, luv.y));
    img = mix(img, lv, inside);
    // vignette: the studio falls off to velvet
    const v = screenUV.sub(0.5).mul(vec2(uAspect, 1)).length();
    img = img.mul(float(1).sub(smoothstep(0.42, 1.05, v).mul(0.62)));
    // MSAA resolves before tone mapping, so bright metal on black still steps: smooth it afterwards,
    // unless the display is dense enough to hide it
    pipeline.outputColorTransform = false;
    img = renderOutput(vec4(img.rgb, 1));
    if (Math.min(devicePixelRatio, settings.dprCap) < 1.5) img = fxaa(img);
    // fine film grain
    const fc: any = screenUV.mul(screenSize).floor();
    const g = hash(fc.x.add(fc.y.mul(4099)).add(time.mul(613.7).fract().mul(7919))).sub(0.5);
    img = vec4(img.rgb.add(vec3(g.mul(mix(0.03, 0.02, uLights)))), 1);
    pipeline.outputNode = img;
  };
  buildPipeline();

  // ── page-space camera ─────────────────────────────────────────────────────────────
  let W = innerWidth;
  let H = innerHeight;
  const resize = () => {
    W = innerWidth;
    H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, settings.dprCap));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.position.set(0, 0, H / 2 / Math.tan(((FOV / 2) * Math.PI) / 180));
    camera.near = camera.position.z * 0.2;
    camera.far = camera.position.z * 4;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    uAspect.value = W / H;
    ctx.width = W;
    ctx.height = H;
    for (const s of slots) s.mod?.onResize?.(ctx);
  };

  let focusBest = { w: -1, d: 2000, f: 400, b: 1.4 };
  const ctx: WorldContext = {
    renderer,
    scene,
    camera,
    materials,
    tier,
    settings,
    width: W,
    height: H,
    keyLight,
    fillLight,
    lightsOut,
    anchor(el: Element | null): Anchor | null {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;
      const top = Math.max(0, r.top);
      const bottom = Math.min(H, r.bottom);
      return {
        x: r.left + r.width / 2 - W / 2,
        y: H / 2 - (r.top + r.height / 2),
        w: r.width,
        h: r.height,
        visible: Math.max(0, bottom - top) / H,
      };
    },
    requestFocus(distance, focalLength, bokeh, weight) {
      if (weight > focusBest.w) focusBest = { w: weight, d: distance, f: focalLength, b: bokeh };
    },
  };

  const slots: Slot[] = MODULES.map((def) => ({
    def,
    mod: null,
    loading: null,
    key: '',
    roots: [],
    parked: false,
  }));
  const routeKey = () => {
    const r = store.get('route');
    return r.name === 'calibre' ? `calibre:${r.slug}` : 'home';
  };
  /**
   * Compiles a module's materials for the real scene pass before it is drawn, a few milliseconds at a
   * time, so arriving at a section never stalls the scroll. For the moment it takes to collect the draw
   * list, everything of this module is shown (parts wait hidden for their cue) and the rest is not.
   */
  const prewarm = async (s: Slot) => {
    const was: [Object3D, boolean][] = [];
    const set = (o: Object3D, v: boolean) => {
      was.push([o, o.visible]);
      o.visible = v;
    };
    const mine = new Set(s.roots);
    for (const c of scene.children) {
      if (mine.has(c)) c.traverse((o) => set(o, true));
      else if (!(c as any).isLight) set(c, false);
    }
    const compiling = scenePass.compileAsync(renderer);
    for (const [o, v] of was) o.visible = v;
    await compiling;
  };
  /**
   * The shadow pass builds a shader for every new material it meets. New casters are let in a few per
   * frame, so a module's first frame does not have to build them all.
   */
  const shadowless: Mesh[] = [];
  const holdShadows = (roots: Object3D[]) => {
    for (const root of roots)
      root.traverse((o) => {
        if (!o.castShadow || !(o as Mesh).isMesh) return;
        o.castShadow = false;
        shadowless.push(o as Mesh);
      });
  };
  const seen = new WeakSet<object>();
  const admitShadows = () => {
    for (let n = 0; n < 4 && shadowless.length; n++) {
      const m = shadowless.shift()!;
      m.castShadow = true;
      const isNew = !seen.has(m.material);
      seen.add(m.material as object);
      if (isNew) return;
    }
  };
  const mount = (s: Slot) => {
    if (s.mod || s.loading) return s.loading;
    s.key = routeKey();
    s.loading = s.def
      .load()
      .then(async (m) => {
        const mod = m.default();
        const before = new Set(scene.children);
        await mod.mount(ctx);
        s.roots = scene.children.filter((o) => !before.has(o));
        s.parked = false;
        holdShadows(s.roots);
        await prewarm(s);
        if (s.def.route === 'calibre' && s.key !== routeKey()) {
          mod.unmount(ctx);
          return;
        }
        s.mod = mod;
      })
      .finally(() => {
        s.loading = null;
      });
    return s.loading;
  };
  const unmount = (s: Slot) => {
    if (!s.mod) return;
    s.mod.unmount(ctx);
    s.mod = null;
  };
  const syncRoute = () => {
    const name = store.get('route').name;
    for (const s of slots) {
      if (s.def.route === 'calibre') {
        if (s.mod && (name !== 'calibre' || s.key !== routeKey())) unmount(s);
        if (name === 'calibre' && !s.mod) void mount(s);
      }
    }
  };
  router.on(() => syncRoute());

  resize();
  addEventListener('resize', resize);

  // eager modules are built during the loader: this is the real loading work the timegrapher shows
  o.onProgress(0.3, 'Cutting wheels and finishing bridges…');
  const eager = slots.filter((s) => s.def.eager && s.def.route === store.get('route').name);
  await Promise.all(eager.map((s) => mount(s)));
  syncRoute();
  o.onProgress(0.65, 'Compiling shaders…');
  await scenePass.compileAsync(renderer);
  o.onProgress(0.95, 'Regulating…');
  let lost = false;

  // the other sections wait for the benchmark: compiling them would spoil it, and they are built for the
  // tier it chooses
  const monitor = new TierMonitor();
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const tierChosen = async () => {
    while (!monitor.settled && !lost) await wait(100);
  };
  // one section at a time: compiling several together would hold up the graphics process, and the page
  let line = tierChosen();
  const mountInTurn = (s: Slot) => {
    const turn = () => (lost ? undefined : (mount(s) ?? undefined));
    return (line = line.then(turn, turn));
  };

  // lazily mount the other home modules as their anchors approach
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const s = slots.find((x) => e.target.matches(x.def.anchor));
        if (s && s.def.route === 'home') void mountInTurn(s);
      }
    },
    { rootMargin: '150% 0px 150% 0px' },
  );
  for (const s of slots) {
    if (s.def.route !== 'home' || s.def.eager) continue;
    const el = document.querySelector(s.def.anchor);
    if (el) io.observe(el);
  }

  // ── context loss ─────────────────────────────────────────────────────────────────
  (renderer as any).onDeviceLost = () => {
    lost = true;
    console.warn('MOVEMENT: GPU device lost; showing the static movement.');
    document.documentElement.classList.remove('has-world');
    document.documentElement.classList.add('no-world');
    store.set('backend', 'none');
  };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    (renderer as any).onDeviceLost?.();
  });

  let switching = false;
  const setTier = (t: Tier) => {
    if (t === tier) return;
    tier = t;
    settings = TIERS[t];
    ctx.tier = t;
    ctx.settings = settings;
    materials.setTier(settings);
    store.set('tier', t);
    applyShadows();
    buildPipeline();
    resize();
    // the new pass is compiled in the background, with the last picture standing: drawn at once, it would
    // hold up the whole page until the driver has linked it
    switching = true;
    void scenePass.compileAsync(renderer).finally(() => (switching = false));
  };

  document.documentElement.classList.add('has-world');
  // `?debug` exposes the renderer to scripts/perf.mjs
  if (new URLSearchParams(location.search).has('debug'))
    Object.assign(window, { __world: { renderer, scene, camera, tier: () => tier } });
  const keyBase = { intensity: 9 };
  let lastFrame = performance.now() / 1000;
  loop.setRender((dt, t) => {
    if (lost || switching || document.hidden) return;
    // the real gap (`dt` is capped for the simulation), short of a pause or a hidden tab
    const gap = Math.min(0.5, t - lastFrame);
    lastFrame = t;
    const next = monitor.frame(gap, shadowless.length > 0 || slots.some((s) => s.loading));
    if (next) setTier(next);
    focusBest = { w: -1, d: camera.position.z, f: 600, b: 0 };
    lightsOut.value = store.get('lightsOut');
    uLights.value = lightsOut.value;
    // key light: a slow raking sweep, low and from the upper left
    const still = store.still;
    const sweep = still ? 0 : Math.sin(t * 0.11) * 0.5;
    const R = camera.position.z * 1.05;
    keyLight.position.set(Math.cos(2.3 + sweep) * R, Math.sin(2.3 + sweep) * R * 0.55 + H * 0.2, R * 0.55);
    keyTarget.position.set(0, 0, 0);
    keyLight.intensity = keyBase.intensity * (1 - lightsOut.value);
    scene.environmentIntensity = 1 - lightsOut.value * 0.985;
    fillLight.intensity = 0;
    const routeName = store.get('route').name;
    for (const s of slots) {
      if (!s.mod) continue;
      // modules kept mounted for the other route are parked: hidden, not updated
      const active = s.def.route === routeName;
      if (active === s.parked) {
        s.parked = !active;
        for (const o of s.roots) o.visible = active;
      }
      if (active) s.mod.update(ctx, dt, t);
    }
    admitShadows();
    const reduced = store.get('reducedMotion');
    uFocus.value += (focusBest.d - uFocus.value) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
    uFocal.value = focusBest.f;
    uBokeh.value = reduced ? 0 : focusBest.b;
    // loupe
    uLoupeAmt.value = loupe.amount;
    if (loupe.amount > 0.01) {
      const r = loupe.radius;
      uLoupeC.value.set(loupe.x / W, loupe.y / H);
      uLoupeR.value = r / H;
      const size = Math.round(r * 2 * Math.min(devicePixelRatio, 2));
      if (loupeRT.width !== size) loupeRT.setSize(size, size);
      const half = r / loupe.zoom;
      loupeCam.copy(camera);
      loupeCam.aspect = 1;
      loupeCam.setViewOffset(W, H, loupe.x - half, loupe.y - half, half * 2, half * 2);
      loupeCam.updateProjectionMatrix();
      renderer.setRenderTarget(loupeRT);
      renderer.render(scene, loupeCam);
      renderer.setRenderTarget(null);
    }
    pipeline.render();
  });

  o.onProgress(1, 'Regulated. +2 s/d, 305°.');

  // then bring the other home sections up one at a time, while the visitor is still on the hero
  const warmUp = async () => {
    await tierChosen();
    for (const s of slots) {
      if (s.def.route !== 'home') continue;
      await wait(1200);
      if (lost || store.get('route').name !== 'home') return;
      await mountInTurn(s);
    }
  };
  void warmUp();
}
