/** Header: marks the current stop of the section links and flips its ink over the paper sheet. */
import { store } from '../core/store';
import { loop } from '../core/loop';

export function initHud() {
  const stops = Array.from(document.querySelectorAll<HTMLElement>('[data-goto]'));
  const markStop = () => {
    const sec = store.get('section');
    const home = store.get('route').name === 'home';
    for (const a of stops) a.setAttribute('aria-current', String(home && a.dataset.goto === sec));
  };
  markStop();
  store.on('section', markStop);
  store.on('route', markStop);

  let onPaper = false;
  loop.add(() => {
    let paper = false;
    if (store.get('route').name === 'calibre') {
      const sheet = document.querySelector('.cs-sheet');
      if (sheet) paper = sheet.getBoundingClientRect().top < 40;
    }
    if (paper !== onPaper) {
      onPaper = paper;
      document.documentElement.classList.toggle('on-paper', paper);
    }
  });
}
