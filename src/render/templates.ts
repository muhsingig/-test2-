/**
 * DOM-free HTML templates. Used at build time (vite.config.ts pre-renders the home page into
 * index.html, so every word is real HTML before any script runs) and at runtime by the router to
 * render case studies.
 */
import {
  about,
  calendarCopy,
  colophon,
  complications,
  contact,
  contactLink,
  escapement,
  featured,
  gearTrainCopy,
  hero,
  loader,
  meta,
  navigation,
  partsTray,
  person,
  projectPage,
  projects,
  published,
  sections,
  services,
  stack,
  techById,
  timeline,
  type Project,
} from '../content/site';

export const esc = (s: string | number) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const MONTHS = calendarCopy.months;

/** instructions differ with the hand that holds the device; CSS shows the right one */
const forInput = (mouse: string, touch: string) =>
  `<span class="for-mouse">${esc(mouse)}</span><span class="for-touch">${esc(touch)}</span>`;

/** the flat crown (static fallback) and the cue drawn beside the rendered one */
const CROWN_ART = `<svg viewBox="-60 -60 120 120" aria-hidden="true" focusable="false"><g class="crown-ctl__knurl" data-knurl></g><circle r="34" class="crown-ctl__face"/><circle r="6" class="crown-ctl__boss"/></svg><span class="crown-ctl__cue" aria-hidden="true"><svg viewBox="0 0 12 60" focusable="false"><path d="M2 8 Q 13 30 2 52 M2 8 l-1 6 M2 8 l6 2 M2 52 l-1 -6 M2 52 l6 -2"/></svg></span>`;

/** a picture of a project's own screen */
const shot = (p: Project, k: number, cls: string, alt = '') =>
  `<img class="${cls}" src="/calibres/${p.slug}/${p.shots[k].file}" alt="${esc(alt)}" width="1200" height="900" loading="lazy" decoding="async">`;

const toolNames = (p: Project) => p.stack.map((s) => esc(techById(s)?.name ?? s)).join(', ');

const mainContact = (cls = '') =>
  `<a${cls ? ` class="${cls}"` : ''} href="${esc(contactLink.href)}">${esc(contactLink.text)}</a>`;

export function renderHud(): string {
  return `
<header class="hud" data-hud>
  <a class="hud__home" href="/" data-link>${esc(person.name)}</a>
  <nav class="hud__nav" aria-label="Main"><ul>${navigation.map((x) => `<li><a href="/#${x.to}" data-goto="${x.to}">${esc(x.label)}</a></li>`).join('')}</ul></nav>
  <div class="hud__right">
    <div class="toggles" role="group" aria-label="Preferences">
      <button class="toggle" type="button" data-toggle="audio" aria-pressed="false">Sound <span class="toggle__state">off</span></button>
      <button class="toggle" type="button" data-toggle="motion" aria-pressed="false">Motion <span class="toggle__state">on</span></button>
    </div>
    <div class="miniwatch" role="img" aria-label="Your local time" data-miniwatch>
      <svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
        <circle r="46" class="mw__case"/>
        <circle r="41" class="mw__dial"/>
        <g class="mw__ticks"></g>
        <line class="mw__hour" x1="0" y1="6" x2="0" y2="-22"/>
        <line class="mw__minute" x1="0" y1="8" x2="0" y2="-33"/>
        <g class="mw__seconds"><line x1="0" y1="10" x2="0" y2="-36"/><circle r="2.4"/></g>
        <circle r="1.6" class="mw__pin"/>
      </svg>
    </div>
  </div>
</header>
<nav class="reserve" aria-label="Sections">
  <div class="reserve__gauge" aria-hidden="true">
    <svg viewBox="0 0 40 400" preserveAspectRatio="none" focusable="false"><path class="reserve__arc" d="M30 6 Q 10 200 30 394"/></svg>
    <span class="reserve__hand" data-reserve-hand></span>
  </div>
  <ol class="reserve__stops">
    ${sections
      .filter((s) => s.id !== 'regulating')
      .map(
        (s) =>
          `<li><a href="#${s.id}" class="reserve__stop" data-goto="${s.id}" aria-label="${esc(s.label)}"><span class="reserve__tick" aria-hidden="true"></span><span class="reserve__name">${esc(s.label)}</span></a></li>`,
      )
      .join('')}
  </ol>
</nav>`;
}

export function renderLoader(): string {
  return `
<div class="loader" id="loader" role="dialog" aria-modal="false" aria-labelledby="loader-title">
  <div class="loader__inner">
    <h2 class="loader__title" id="loader-title">${esc(loader.title)}</h2>
    <div class="tg" aria-hidden="true">
      <svg class="tg__screen" viewBox="0 0 600 220" preserveAspectRatio="none" focusable="false">
        <g class="tg__grid"></g>
        <g class="tg__trace" data-tg-trace></g>
      </svg>
    </div>
    <p class="loader__status" data-tg-status aria-live="polite">Loading the watch</p>
    <div class="loader__actions">
      <button type="button" class="btn btn--main" data-loader="sound">${esc(loader.sound)}</button>
      <button type="button" class="btn btn--quiet" data-loader="silent">${esc(loader.silent)}</button>
    </div>
  </div>
</div>`;
}

function renderHero(): string {
  return `
<section class="s-hero" id="exploded" aria-labelledby="hero-title" data-section="exploded">
  <div class="s-hero__sticky">
    <div class="anchor anchor--hero" data-anchor="hero"></div>
    <div class="s-hero__copy">
      <h1 class="s-hero__title" id="hero-title">${person.name
        .split(' ')
        .map((w) => `<span class="s-hero__word">${esc(w)}</span>`)
        .join(' ')}</h1>
      <p class="s-hero__line">${esc(hero.line)}</p>
      <p><a class="btn btn--main" href="#complications" data-goto="complications">${esc(hero.work)}</a></p>
    </div>
    <p class="s-hero__hint" data-assembly-hint aria-hidden="true">${esc(hero.scrollHint)}</p>
  </div>
</section>`;
}

function renderEscapement(): string {
  const words = escapement.text.split(' ');
  return `
<section class="s-esc" id="escapement" aria-labelledby="esc-title" data-section="escapement">
  <div class="s-esc__sticky">
    <div class="anchor anchor--esc" data-anchor="escapement"></div>
    <div class="s-esc__copy">
      <h2 class="s-esc__title" id="esc-title">${esc(escapement.heading)}</h2>
      <p class="s-esc__text" data-manifesto>${words.map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(' ')}</p>
    </div>
  </div>
  <div class="s-esc__sheet">
    <h3 class="s-esc__sheet-title">${esc(services.heading)}</h3>
    <ul class="makes">
      ${services.items
        .map(
          (s) =>
            `<li class="make"><h4 class="make__name">${esc(s.category)}</h4><p class="make__text">${esc(s.text)}</p><ul class="make__work">${projects
              .filter((p) => p.category === s.category)
              .map((p) => `<li><a href="/calibre/${p.slug}" data-link>${esc(p.name)}</a></li>`)
              .join('')}</ul></li>`,
        )
        .join('')}
    </ul>
  </div>
</section>`;
}

function renderComplications(): string {
  return `
<section class="s-cx" id="complications" aria-labelledby="cx-title" data-section="complications" style="--count:${featured.length}">
  <div class="s-cx__sticky">
    <div class="s-cx__head">
      <h2 class="s-cx__title" id="cx-title">${esc(complications.heading)}</h2>
    </div>
    <div class="s-cx__watch">
      <a class="s-cx__dial anchor" data-anchor="dial" href="/calibre/${featured[0].slug}" data-link data-cx-dial aria-label="Read about ${esc(featured[0].name)}"></a>
      <div class="crown-ctl crown-ctl--dial" role="slider" tabindex="0" data-cx-crown
        aria-label="${esc(complications.crownLabel)}" aria-orientation="vertical" aria-valuemin="1" aria-valuemax="${featured.length}" aria-valuenow="1"
        aria-valuetext="1 of ${featured.length}: ${esc(featured[0].name)}, ${esc(featured[0].kind)}" aria-describedby="cx-hint">${CROWN_ART}</div>
    </div>
    <div class="s-cx__info" data-cx-info aria-live="polite">
      ${featured
        .map(
          (p, i) => `
      <article class="cx-card${i === 0 ? ' is-active' : ''}" data-cx-card="${i}" ${i === 0 ? '' : 'hidden'}>
        ${shot(p, 0, 'cx-card__shot')}
        <h3 class="cx-card__title">${esc(p.name)}<span class="sr-only">, </span><span class="cx-card__what">${esc(p.kind)}</span></h3>
        <p class="cx-card__summary">${esc(p.summary)}</p>
        <a class="btn btn--main" href="/calibre/${p.slug}" data-link>${esc(complications.open)}<span class="sr-only"> about ${esc(p.name)}</span></a>
      </article>`,
        )
        .join('')}
    </div>
    <div class="s-cx__control">
      <p class="s-cx__hint" id="cx-hint">${esc(complications.hint)}</p>
      <ol class="s-cx__list">
        ${featured.map((p, i) => `<li><button type="button" data-cx-goto="${i}" aria-current="${i === 0}">${esc(p.name)}</button></li>`).join('')}
      </ol>
    </div>
  </div>
</section>`;
}

function renderGearTrain(): string {
  return `
<section class="s-gt" id="gear-train" aria-labelledby="gt-title" data-section="gear-train">
  <div class="s-gt__head">
    <h2 class="s-gt__title" id="gt-title">${esc(gearTrainCopy.heading)}</h2>
    <p class="s-gt__intro">${forInput(gearTrainCopy.intro, gearTrainCopy.introTouch)}</p>
  </div>
  <div class="s-gt__body">
    <div class="s-gt__stage anchor" data-anchor="gear-train">
      <div class="s-gt__twins" data-gt-twins>
        ${stack
          .map(
            (t) =>
              `<div class="gt-twin" data-gt-twin="${t.id}" data-weight="${t.weight}" role="slider" tabindex="0" aria-label="${esc(t.name)} gear" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0" aria-valuetext="${esc(t.name)}: engaged" aria-describedby="gt-help"><span class="gt-twin__name">${esc(t.name)}</span></div>`,
          )
          .join('')}
      </div>
      <p class="sr-only" id="gt-help">Arrow keys spin the gear. Enter or Space engages or disengages it.</p>
    </div>
    <aside class="s-gt__side">
      <p class="s-gt__readout" data-gt-readout aria-live="polite">${esc(gearTrainCopy.allEngaged(stack.length))}</p>
      <p class="s-gt__hover" data-gt-hover aria-hidden="true"></p>
      <ul class="gt-projects" data-gt-projects>
        ${projects
          .map(
            (p) =>
              `<li class="gt-project" data-gt-project="${p.slug}"><span class="gt-project__dial" aria-hidden="true"><svg viewBox="-10 -10 20 20" focusable="false"><circle r="8.5"/><line x1="0" y1="2" x2="0" y2="-7" data-gt-hand/></svg></span><span class="gt-project__name">${esc(p.name)}</span> <span class="gt-project__state" data-gt-state>${esc(gearTrainCopy.turning)}</span></li>`,
          )
          .join('')}
      </ul>
    </aside>
  </div>
</section>`;
}

function renderCalendar(assets: string[]): string {
  return `
<section class="s-cal" id="calendar" aria-labelledby="cal-title" data-section="calendar" style="--count:${timeline.length}">
  <div class="s-cal__sticky">
    <div class="s-cal__mech anchor" data-anchor="calendar" aria-hidden="true">
      <div class="cal-apertures">
        <span class="cal-ap cal-ap--day" data-cal="day">${pad(timeline[0].day)}</span>
        <span class="cal-ap cal-ap--month" data-cal="month">${MONTHS[timeline[0].month - 1]}</span>
        <span class="cal-ap cal-ap--year" data-cal="year">${timeline[0].year}</span>
      </div>
    </div>
    <div class="s-cal__copy">
      <h2 class="s-cal__title" id="cal-title">${esc(about.heading)}</h2>
      <div class="s-cal__bio">${about.bio.map((b) => `<p>${esc(b)}</p>`).join('')}</div>
      <figure class="s-cal__portrait anchor" data-anchor="portrait">
        ${assets.includes('portrait.jpg') ? '<img src="/portrait.jpg" alt="" data-portrait-img hidden>' : ''}
        <figcaption class="sr-only">${esc(about.portraitAlt)}</figcaption>
      </figure>
    </div>
    <ol class="s-cal__milestones" data-cal-list>
      ${timeline
        .map(
          (m, i) =>
            `<li class="ms${i === 0 ? ' is-active' : ''}" data-ms="${i}"><time datetime="${m.year}-${pad(m.month)}-${pad(m.day)}">${m.day} ${MONTHS[m.month - 1]} ${m.year}</time><h3>${esc(m.title)}</h3><p>${esc(m.text)}</p></li>`,
        )
        .join('')}
    </ol>
  </div>
</section>`;
}

function renderPartsTray(): string {
  return `
<section class="s-pt" id="parts-tray" aria-labelledby="pt-title" data-section="parts-tray">
  <div class="s-pt__head">
    <h2 class="s-pt__title" id="pt-title">${esc(partsTray.heading)}</h2>
    <p class="s-pt__hint">${forInput(partsTray.hint, partsTray.hintTouch)}</p>
    <div class="chips" role="group" aria-label="Filter projects">
      ${partsTray.filters.map((f, i) => `<button type="button" class="chip" data-pt-filter="${f}" aria-pressed="${i === 0}">${f}</button>`).join('')}
    </div>
  </div>
  <div class="s-pt__layout">
    <ul class="tray anchor" data-anchor="tray" data-pt-grid>
      ${[...projects.filter((p) => !p.featured), ...featured]
        .map(
          (p) =>
            `<li class="tray__cell" data-pt-cell="${p.slug}" data-category="${p.category}"><button type="button" class="tray__part" data-pt-part="${p.slug}" aria-expanded="false" aria-controls="pt-detail"><span class="tray__slot anchor" data-pt-slot="${p.slug}" aria-hidden="true"></span><span class="tag"><span class="tag__title">${esc(p.name)}</span><span class="sr-only">, </span><span class="tag__meta">${esc(p.kind)}</span></span></button></li>`,
        )
        .join('')}
    </ul>
    <div class="pt-detail" id="pt-detail" data-pt-detail aria-live="polite">
      <div class="pt-detail__loupe anchor" data-anchor="pt-loupe" aria-hidden="true"></div>
      <div class="pt-detail__body" data-pt-body><p class="pt-detail__empty">${esc(partsTray.empty)}</p></div>
    </div>
  </div>
</section>`;
}

function renderCrown(): string {
  return `
<section class="s-cr" id="crown" aria-labelledby="cr-title" data-section="crown">
  <div class="s-cr__sticky">
    <div class="anchor--crown">
      <div class="anchor" data-anchor="crown"></div>
      <div class="crown-ctl crown-ctl--finale" role="slider" tabindex="0" data-cr-crown
        aria-label="Winding crown" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="6" aria-valuetext="Power reserve 6 percent">${CROWN_ART}</div>
    </div>
    <div class="s-cr__prompt" data-cr-prompt>
      <h2 class="s-cr__title" id="cr-title">${esc(contact.heading)}</h2>
      <p class="s-cr__hint">${forInput(contact.windHint, contact.windHintTouch)}</p>
      <div class="s-cr__wind">
        <button type="button" class="btn btn--main s-cr__button" data-cr-button>${esc(contact.windButton)}</button>
      </div>
      <p class="s-cr__direct">${esc(contact.direct)} ${mainContact()}</p>
    </div>
    <div class="s-cr__cta" data-cr-cta hidden>
      <h2 class="s-cr__headline">${esc(contact.cta)}</h2>
      <p class="s-cr__link">${mainContact()}</p>
      <p class="s-cr__time">${esc(contact.localTime)} ${esc(person.city)}: <span data-local-time>--:--:--</span></p>
    </div>
  </div>
</section>`;
}

export function renderHome(assets: string[] = []): string {
  return `
<div class="view view--home" data-view="home">
  <div class="movement-track" data-movement-track>
    ${renderHero()}
    ${renderEscapement()}
    ${renderComplications()}
  </div>
  ${renderGearTrain()}
  ${renderCalendar(assets)}
  ${renderPartsTray()}
  ${renderCrown()}
  <footer class="colophon"><p>${esc(colophon)}</p><p>${mainContact()}</p></footer>
</div>`;
}

export function renderCalibre(p: Project): string {
  const next = projects[(projects.indexOf(p) + 1) % projects.length];
  const fi = featured.indexOf(p);
  return `
<article class="view view--calibre" data-view="calibre" data-slug="${p.slug}" style="--accent-h:${p.accentHue}">
  <header class="cs-hero">
    <div class="cs-hero__dial anchor" data-anchor="calibre-hero" aria-hidden="true"></div>
    <div class="cs-hero__copy">
      <h1 class="cs-hero__title">${esc(p.name)}<span class="sr-only">, ${esc(p.kind)}</span></h1>
      <p class="cs-hero__summary">${esc(p.summary)}</p>
      <p class="cs-hero__links">${p.url ? `<a class="btn btn--main" href="${esc(p.url)}">${esc(projectPage.visit)}</a>` : ''}<a class="btn ${p.url ? 'btn--quiet' : 'btn--main'}" href="${esc(p.repo)}">${esc(projectPage.code)}</a></p>
    </div>
  </header>
  <div class="cs-sheet">
    <div class="cs-notes">
      <section class="cs-note"><h2>${esc(projectPage.about)}</h2><p>${esc(p.about)}</p></section>
      <section class="cs-note"><h2>${esc(projectPage.build)}</h2><p>${esc(p.build)}</p></section>
      <dl class="cs-specs">
        <div><dt>${esc(projectPage.category)}</dt><dd>${esc(p.kind.replace(/^[a-z]/, (c) => c.toUpperCase()))}</dd></div>
        <div><dt>${esc(projectPage.published)}</dt><dd>${esc(published(p))}</dd></div>
        <div><dt>${esc(projectPage.tools)}</dt><dd>${toolNames(p)}</dd></div>
      </dl>
    </div>
    ${
      p.shots.length
        ? `<section class="cs-shots" data-count="${p.shots.length}" aria-labelledby="cs-shots-title">
      <h2 id="cs-shots-title">${esc(projectPage.shots)}</h2>
      <ul>${p.shots.map((s, k) => `<li><figure>${shot(p, k, 'cs-shots__img', s.caption)}<figcaption aria-hidden="true">${esc(s.caption)}</figcaption></figure></li>`).join('')}</ul>
    </section>`
        : ''
    }
    <nav class="cs-nav" aria-label="${esc(projectPage.nav)}">
      <a class="cs-nav__next" href="/calibre/${next.slug}" data-link>${esc(projectPage.next)} ${esc(next.name)}</a>
      <a class="link" href="/" data-link data-back${fi >= 0 ? ` data-wheel="${fi}"` : ''}>${esc(projectPage.back)}</a>
    </nav>
  </div>
</article>`;
}

export function renderCursor(): string {
  return `
<div class="tweezers" aria-hidden="true" data-cursor>
  <svg viewBox="-20 -4 40 120" focusable="false">
    <g class="tweezers__arm tweezers__arm--l"><path d="M-1.2 0 L-7 92 Q-7.6 100 -6 112 L-4.6 112 Q-4.4 100 -3.4 92 L-0.2 0 Z"/></g>
    <g class="tweezers__arm tweezers__arm--r"><path d="M1.2 0 L7 92 Q7.6 100 6 112 L4.6 112 Q4.4 100 3.4 92 L0.2 0 Z"/></g>
  </svg>
</div>
<div class="loupe-ring" aria-hidden="true" data-loupe><span class="loupe-ring__label">4×</span></div>`;
}

export function renderBody(assets: string[] = []): string {
  return `
<a class="skip-link" href="#main">Skip to content</a>
<canvas id="world" class="world" aria-hidden="true"></canvas>
${renderLoader()}
${renderHud()}
<main id="main" tabindex="-1">
${renderHome(assets)}
</main>
<div id="announcer" class="sr-only" aria-live="polite"></div>
${renderCursor()}
<noscript><style>.loader{display:none}</style></noscript>`;
}

export function renderHead(): string {
  return `
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<link rel="canonical" href="${meta.url}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${meta.url}/">
<meta property="og:image" content="${meta.url}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0A0A0B">`;
}
