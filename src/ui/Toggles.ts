import { store } from '../core/store';
import { audio } from '../audio/engine';
import { announce } from '../core/a11y';

export function initToggles() {
  const snd = document.querySelector<HTMLButtonElement>('[data-toggle="audio"]')!;
  const mot = document.querySelector<HTMLButtonElement>('[data-toggle="motion"]')!;
  const sync = () => {
    snd.setAttribute('aria-pressed', String(store.get('audio')));
    snd.querySelector('.toggle__state')!.textContent = store.get('audio') ? 'on' : 'off';
    const paused = store.get('motionPaused') || store.get('reducedMotion');
    mot.setAttribute('aria-pressed', String(paused));
    mot.querySelector('.toggle__state')!.textContent = paused ? 'paused' : 'on';
  };
  sync();
  store.on('audio', sync);
  store.on('motionPaused', sync);
  store.on('reducedMotion', sync);
  snd.addEventListener('click', async () => {
    if (store.get('audio')) audio.disable();
    else await audio.enable();
    announce(store.get('audio') ? 'Sound on' : 'Sound off');
  });
  mot.addEventListener('click', () => {
    store.set('motionPaused', !store.get('motionPaused'));
    announce(store.get('motionPaused') ? 'Motion paused' : 'Motion on');
  });
}
