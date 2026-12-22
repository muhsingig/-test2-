import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import '@fontsource/geist-mono/latin-400.css';
import '@fontsource/geist-mono/latin-500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/sections/hero.css';
import './styles/sections/escapement.css';
import './styles/sections/complications.css';
import './styles/sections/gear-train.css';
import './styles/sections/calendar.css';
import './styles/sections/parts-tray.css';
import './styles/sections/crown.css';
import './styles/sections/calibre.css';

import { store, type Tier } from './core/store';
import { initA11y } from './core/a11y';
import { breathe } from './core/breathe';
import { loop } from './core/loop';
import { scroll } from './core/scroll';
import { router } from './core/router';
import { movement } from './mechanics/sim';
import { audio } from './audio/engine';
import { tick } from './audio/voices/tick';
import { initHud } from './ui/Hud';
import { initMiniWatch } from './ui/MiniWatch';
import { initPowerReserve } from './ui/PowerReserve';
import { initToggles } from './ui/Toggles';
import { initFocusBracket } from './ui/FocusBracket';
import { initCursor } from './ui/Cursor';
import { initLoupe } from './ui/Loupe';
import { startLoader } from './scenes/Regulating';
import { initHero } from './sections/hero';
import { initEscapement } from './sections/escapement';
import { initComplications } from './sections/complications';
import { initGearTrain } from './sections/gearTrain';
import { initCalendar } from './sections/calendar';
import { initPartsTray } from './sections/partsTray';
import { initCrown } from './sections/crown';
import { initCalibreSheet } from './sections/calibreSheet';

const params = new URLSearchParams(location.search);

async function boot() {
  initA11y();
  // the movement is wound and released at boot: the timegrapher listens to it from the first frame
  movement.release();
  loop.start();
  scroll.init();
  scroll.stop();
  await breathe();
  initHud();
  initMiniWatch();
  initPowerReserve();
  initToggles();
  initFocusBracket();
  initCursor();
  initLoupe();
  await breathe();
  initHero();
  initEscapement();
  initComplications();
  await breathe();
  initGearTrain();
  initCalendar();
  await breathe();
  initPartsTray();
  initCrown();
  initCalibreSheet();
  await breathe();
  router.init();

  // escapement sound, only once the visitor can see an assembled movement
  movement.onBeat((e) => {
    if (!audio.on || !audio.voices) return;
    const audible =
      store.get('route').name === 'calibre' ||
      store.get('assembly') >= 0.999 ||
      store.get('section') !== 'exploded';
    if (!audible) return;
    const level = 0.35 + 0.65 * Math.min(1, movement.amplitudeDeg / 300);
    tick(audio.voices, e.type, e.pallet, level);
  });

  const loader = startLoader();
  const wantWorld = params.get('backend') !== 'none';
  let worldReady: Promise<void> = Promise.resolve();
  if (wantWorld) {
    loader.setProgress(0.08, 'Fetching the movement…');
    worldReady = import('./core/world')
      .then(async ({ startWorld }) => {
        loader.setProgress(0.3, 'Starting the renderer…');
        await startWorld({ onProgress: (p, s) => loader.setProgress(0.3 + p * 0.7, s) });
      })
      .catch((err) => {
        console.warn('MOVEMENT: rendering unavailable, showing the static movement.', err);
        fallback();
      });
  } else fallback();

  Promise.all([loader.done, worldReady.then(() => loader.setProgress(1, 'Regulated. +2 s/d, 305°.'))]).then(
    async ([choice]) => {
      if (choice === 'sound') await audio.enable();
      await loader.close();
      scroll.start();
      scroll.refresh();
      // debug/test jump: ?section=<id>
      const jump = params.get('section');
      if (jump && store.get('route').name === 'home') scroll.goTo(jump, true);
    },
  );
  // never block the visitor on loading: after 4 s the loader leaves even if the GPU is still busy
  loader.done.then(() =>
    setTimeout(() => {
      if (!store.get('ready')) loader.close().then(() => (scroll.start(), scroll.refresh()));
    }, 2500),
  );
}

function fallback() {
  store.set('backend', 'none');
  document.documentElement.classList.add('no-world');
}

// the designed static fallback: a plan-view drawing of the calibre in place of the 3D movement
store.on('backend', (b) => {
  if (b !== 'none' || document.querySelector('.static-movement')) return;
  const host = document.querySelector<HTMLElement>('[data-anchor="hero"]');
  if (host) import('./ui/StaticMovement').then(({ mountStaticMovement }) => mountStaticMovement(host));
  import('./ui/StaticSections').then(({ mountStaticSections }) => mountStaticSections());
});

if (params.get('tier')) store.set('tier', params.get('tier') as Tier);
void boot();
