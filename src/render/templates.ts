/**
 * DOM-free HTML templates. Used at build time (vite.config.ts pre-renders the home page into
 * index.html, so every word is real HTML before any script runs) and at runtime by the router to
 * render case studies.
 */
import {
  about,
  complications,
  contact,
  featured,
  calibreSheet,
  calendarCopy,
  colophon,
  gearTrainCopy,
  hero,
  manifesto,
  meta,
  navigation,
  partsTray,
  person,
  projects,
  sections,
  services,
  servicesSheet,
  stack,
  techById,
  timeline,
  workshop,
  type Project,
} from '../content/site';

export const esc = (s: string | number) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const label = (id: string) => {
  const s = sections.find((x) => x.id === id)!;
  return `<p class="eng-label"><span class="eng-label__index">${s.index}</span> ${esc(s.label)}</p>`;
};

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const MONTHS = calendarCopy.months;

/** instructions differ with the hand that holds the device; CSS shows the right one */
const forInput = (mouse: string, touch: string) =>
  `<span class="for-mouse">${esc(mouse)}</span><span class="for-touch">${esc(touch)}</span>`;

/** the flat crown (static fallback) and the cue drawn beside the rendered one */
const CROWN_ART = `<svg viewBox="-60 -60 120 120" aria-hidden="true" focusable="false"><g class="crown-ctl__knurl" data-knurl></g><circle r="34" class="crown-ctl__face"/><circle r="6" class="crown-ctl__boss"/></svg><span class="crown-ctl__cue" aria-hidden="true"><svg viewBox="0 0 12 60" focusable="false"><path d="M2 8 Q 13 30 2 52 M2 8 l-1 6 M2 8 l6 2 M2 52 l-1 -6 M2 52 l6 -2"/></svg></span>`;

/** 4100 → 4,100 */
const figure = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });

const socials = () =>
  person.socials.map((x) => `<li><a href="${esc(x.href)}">${esc(x.label)}</a></li>`).join('');

/** what a part is called on its label: the client for featured work, the project's own name otherwise */
const partName = (p: Project) => (p.featured ? p.client : p.title.split(':')[0]);

export function renderHud(): string {
  return `
<header class="hud" data-hud>
  <div class="hud__mark"><a class="hud__home" href="/" data-link aria-label="${esc(person.name)}, home">
    <span class="hud__workshop"><span class="hud__workshop-long">${esc(workshop.name)}</span><span class="hud__workshop-short" aria-hidden="true">${esc(workshop.name.split(' · ')[0])}</span></span>
  </a>
  <p class="hud__section" aria-live="off"><span data-hud-index>01</span><span data-hud-label>Exploded view</span></p></div>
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
<nav class="reserve" aria-label="Power reserve and sections">
  <p class="reserve__title" aria-hidden="true">Power<br>reserve</p>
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
  <p class="reserve__value" aria-live="off"><span data-reserve-value>100</span>%</p>
</nav>`;
}

export function renderLoader(): string {
  return `
<div class="loader" id="loader" role="dialog" aria-modal="false" aria-labelledby="loader-title">
  <div class="loader__inner">
    <p class="eng-label"><span class="eng-label__index">00</span> Regulating</p>
    <h2 class="loader__title" id="loader-title">${esc(workshop.calibre)} on the timegrapher</h2>
    <div class="tg" aria-hidden="true">
      <svg class="tg__screen" viewBox="0 0 600 220" preserveAspectRatio="none" focusable="false">
        <g class="tg__grid"></g>
        <g class="tg__trace" data-tg-trace></g>
      </svg>
    </div>
    <dl class="tg__readouts">
      <div><dt>Rate</dt><dd data-tg="rate">+0 s/d</dd></div>
      <div><dt>Amplitude</dt><dd data-tg="amp">0°</dd></div>
      <div><dt>Beat error</dt><dd data-tg="beat">0.0 ms</dd></div>
      <div><dt>Frequency</dt><dd>28,800 vph</dd></div>
    </dl>
    <p class="loader__status" data-tg-status aria-live="polite">Preparing the movement…</p>
    <div class="loader__actions">
      <button type="button" class="btn btn--line" data-loader="sound">Sound on</button>
      <button type="button" class="btn btn--quiet" data-loader="silent">Continue silently</button>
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
      <p class="eng-label s-hero__kicker"><span class="eng-label__index">01</span> ${esc(hero.kicker)} · ${esc(person.city)}</p>
      <h1 class="s-hero__title" id="hero-title">
        <span class="s-hero__name">${esc(person.name)}</span>
        <span class="s-hero__role">${esc(person.role)
          .split(' ')
          .map((w, i) => `<span class="s-hero__word" style="--i:${i}">${w}</span>`)
          .join(' ')}</span>
      </h1>
      <p class="s-hero__line">${esc(hero.line)}</p>
    </div>
    <div class="s-hero__readout" aria-hidden="true">
      <p><span>Assembly</span> <b data-assembly-count>00</b>/<b data-assembly-total>00</b> parts</p>
      <p><span>Operation</span> <b data-assembly-step>Exploded</b></p>
      <p class="s-hero__hint" data-assembly-hint>${esc(hero.scrollHint)}</p>
    </div>
  </div>
</section>`;
}

function renderEscapement(): string {
  const words = manifesto.text.split(' ');
  return `
<section class="s-esc" id="escapement" aria-labelledby="esc-title" data-section="escapement">
  <div class="s-esc__sticky">
    <div class="anchor anchor--esc" data-anchor="escapement"></div>
    <div class="s-esc__copy">
      ${label('escapement')}
      <h2 class="s-esc__title" id="esc-title">${esc(manifesto.heading)}</h2>
      <p class="s-esc__text" data-manifesto>${words.map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(' ')}</p>
    </div>
  </div>
  <div class="s-esc__sheet">
    <h3 class="eng-label s-esc__sheet-title">${esc(servicesSheet.title)}</h3>
    <div class="spec-wrap">
      <table class="spec">
        <caption class="sr-only">${esc(servicesSheet.caption)}</caption>
        <thead><tr>${[servicesSheet.code, servicesSheet.name, servicesSheet.length, servicesSheet.receive, servicesSheet.detail].map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>
          ${services
            .map(
              (s) =>
                `<tr><td class="spec__code">${esc(s.code)}</td><th scope="row">${esc(s.name)}</th><td data-label="${esc(servicesSheet.length)}">${esc(s.length)}</td><td data-label="${esc(servicesSheet.receive)}">${esc(s.receive)}</td><td class="spec__detail">${esc(s.detail)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </div>
</section>`;
}

function renderComplications(): string {
  return `
<section class="s-cx" id="complications" aria-labelledby="cx-title" data-section="complications" style="--count:${featured.length}">
  <div class="s-cx__sticky">
    <div class="s-cx__head">
      ${label('complications')}
      <h2 class="s-cx__title" id="cx-title">${esc(complications.heading)}</h2>
    </div>
    <div class="s-cx__watch">
      <a class="s-cx__dial anchor" data-anchor="dial" href="/calibre/${featured[0].slug}" data-link data-cx-dial aria-label="Open the calibre sheet for ${esc(featured[0].client)}"></a>
      <div class="crown-ctl crown-ctl--dial" role="slider" tabindex="0" data-cx-crown
        aria-label="${esc(complications.crownLabel)}" aria-orientation="vertical" aria-valuemin="1" aria-valuemax="${featured.length}" aria-valuenow="1"
        aria-valuetext="1 of ${featured.length}: ${esc(featured[0].client)}, ${esc(featured[0].title)}" aria-describedby="cx-hint">${CROWN_ART}</div>
    </div>
    <div class="s-cx__info" data-cx-info aria-live="polite">
      ${featured
        .map(
          (p, i) => `
      <article class="cx-card${i === 0 ? ' is-active' : ''}" data-cx-card="${i}" ${i === 0 ? '' : 'hidden'}>
        <p class="cx-card__no">No. ${pad(i + 1)} <span>/ ${pad(featured.length)}</span></p>
        <h3 class="cx-card__title"><span class="cx-card__client">${esc(p.client)}</span> <span class="cx-card__what">${esc(p.title)}</span></h3>
        <p class="cx-card__summary">${esc(p.summary)}</p>
        <dl class="cx-card__meta"><div><dt>${esc(calibreSheet.year)}</dt><dd>${p.year}</dd></div><div><dt>${esc(calibreSheet.role)}</dt><dd>${esc(p.role)}</dd></div></dl>
        <a class="link-arrow" href="/calibre/${p.slug}" data-link>${esc(complications.open)} <span aria-hidden="true">→</span></a>
      </article>`,
        )
        .join('')}
    </div>
    <div class="s-cx__control">
      <p class="s-cx__hint" id="cx-hint">${esc(complications.hint)}</p>
      <ol class="s-cx__list">
        ${featured.map((p, i) => `<li><button type="button" data-cx-goto="${i}" aria-current="${i === 0}"><span>${pad(i + 1)}</span> ${esc(p.client)}</button></li>`).join('')}
      </ol>
    </div>
  </div>
</section>`;
}

function renderGearTrain(): string {
  return `
<section class="s-gt" id="gear-train" aria-labelledby="gt-title" data-section="gear-train">
  <div class="s-gt__head">
    ${label('gear-train')}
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
              `<li class="gt-project" data-gt-project="${p.slug}"><span class="gt-project__dial" aria-hidden="true"><svg viewBox="-10 -10 20 20" focusable="false"><circle r="8.5"/><line x1="0" y1="2" x2="0" y2="-7" data-gt-hand/></svg></span><span class="gt-project__name">${esc(partName(p))}</span> <span class="gt-project__stack">${p.stack.map((s) => esc(techById(s)?.name ?? s)).join(' · ')}</span><span class="gt-project__state" data-gt-state>${esc(gearTrainCopy.turning)}</span></li>`,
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
      ${label('calendar')}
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
            `<li class="ms${i === 0 ? ' is-active' : ''}" data-ms="${i}"><time datetime="${m.year}-${pad(m.month)}-${pad(m.day)}">${pad(m.day)} ${MONTHS[m.month - 1]} ${m.year}</time><h3>${esc(m.title)}</h3><p>${esc(m.text)}</p></li>`,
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
    ${label('parts-tray')}
    <h2 class="s-pt__title" id="pt-title">${esc(partsTray.heading)}</h2>
    <p class="s-pt__hint">${forInput(partsTray.hint, partsTray.hintTouch)}</p>
    <div class="chips" role="group" aria-label="Filter parts">
      ${partsTray.filters.map((f, i) => `<button type="button" class="chip" data-pt-filter="${f}" aria-pressed="${i === 0}">${f}</button>`).join('')}
    </div>
  </div>
  <div class="s-pt__layout">
    <ul class="tray anchor" data-anchor="tray" data-pt-grid>
      ${[...projects.filter((p) => !p.featured), ...featured]
        .map(
          (p) =>
            `<li class="tray__cell" data-pt-cell="${p.slug}" data-category="${p.category}"><button type="button" class="tray__part" data-pt-part="${p.slug}" aria-expanded="false" aria-controls="pt-detail"><span class="tray__slot anchor" data-pt-slot="${p.slug}" aria-hidden="true"></span><span class="tag"><span class="tag__title">${esc(partName(p))}</span><span class="tag__meta">${p.year} · ${esc(p.part)}</span></span><span class="sr-only">${esc(p.title)}, ${p.category}</span></button></li>`,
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
      ${label('crown')}
      <h2 class="s-cr__title" id="cr-title">${esc(contact.low)}</h2>
      <p class="s-cr__hint">${forInput(contact.windHint, contact.windHintTouch)}</p>
      <div class="s-cr__wind">
        <button type="button" class="btn btn--line s-cr__button" data-cr-button>${esc(contact.windButton)}</button>
      </div>
      <p class="s-cr__meter" aria-hidden="true"><span>Reserve</span> <b data-cr-value>6</b>%</p>
      <p class="s-cr__direct">${esc(contact.direct)} <a href="mailto:${esc(person.email)}">${esc(person.email)}</a></p>
    </div>
    <div class="s-cr__cta" data-cr-cta hidden>
      <p class="eng-label">${esc(workshop.calibre)} · running</p>
      <h2 class="s-cr__headline">${esc(contact.cta)}</h2>
      <p class="s-cr__email"><a href="mailto:${esc(person.email)}">${esc(person.email)}</a>
        <button type="button" class="btn btn--quiet" data-copy-email>${esc(contact.copy)}</button></p>
      <ul class="s-cr__socials">${socials()}</ul>
      <dl class="s-cr__facts">
        <div><dt>${esc(contact.localTime)} ${esc(person.city)}</dt><dd data-local-time>--:--:--</dd></div>
        <div><dt>Availability</dt><dd>${esc(person.availability)}</dd></div>
      </dl>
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
  <footer class="colophon"><p>${esc(workshop.name)} · ${esc(person.city)} · ${esc(colophon)}</p>
    <p><a class="colophon__email" href="mailto:${esc(person.email)}">${esc(person.email)}</a></p>
    <ul>${socials()}</ul></footer>
</div>`;
}

export function renderCalibre(p: Project): string {
  const i = projects.indexOf(p);
  const next = projects[(i + 1) % projects.length];
  const fi = featured.indexOf(p);
  return `
<article class="view view--calibre" data-view="calibre" data-slug="${p.slug}" style="--accent-h:${p.accentHue}">
  <header class="cs-hero">
    <div class="cs-hero__dial anchor" data-anchor="calibre-hero" aria-hidden="true"></div>
    <div class="cs-hero__copy">
      <p class="eng-label">${esc(calibreSheet.label)} · ${esc(workshop.code)}-${pad(i + 1)}</p>
      <h1 class="cs-hero__title"><span>${esc(p.client)}</span> ${esc(p.title)}</h1>
      <p class="cs-hero__summary">${esc(p.summary)}</p>
      ${p.url ? `<a class="link-arrow" href="${esc(p.url)}" rel="noopener">${esc(calibreSheet.visit)} <span aria-hidden="true">→</span></a>` : ''}
    </div>
  </header>
  <div class="cs-sheet">
    <dl class="cs-specs">
      <div><dt>${esc(calibreSheet.client)}</dt><dd>${esc(p.client)}</dd></div>
      <div><dt>${esc(calibreSheet.year)}</dt><dd>${p.year}</dd></div>
      <div><dt>${esc(calibreSheet.role)}</dt><dd>${esc(p.role)}</dd></div>
      <div><dt>${esc(calibreSheet.timeline)}</dt><dd>${esc(p.timeline)}</dd></div>
      <div><dt>${esc(calibreSheet.category)}</dt><dd>${esc(p.category)}</dd></div>
      <div><dt>${esc(calibreSheet.finish)}</dt><dd>${esc(calibreSheet.finishValue.replace('{p}', p.guillochePattern))}</dd></div>
    </dl>
    <section class="cs-parts" aria-labelledby="cs-stack"><h2 id="cs-stack" class="eng-label">${esc(calibreSheet.components)}</h2>
      <ul>${p.stack.map((s, k) => `<li><span class="cs-parts__no">${pad(k + 1)}</span>${esc(techById(s)?.name ?? s)}</li>`).join('')}</ul>
    </section>
    <section class="cs-notes" aria-labelledby="cs-notes-title">
      <h2 id="cs-notes-title" class="cs-notes__title">${esc(calibreSheet.notes)}</h2>
      <div class="cs-note"><h3>${esc(calibreSheet.problem)}</h3><p>${esc(p.problem)}</p></div>
      <div class="cs-note"><h3>${esc(calibreSheet.approach)}</h3><p>${esc(p.approach)}</p></div>
      <div class="cs-note"><h3>${esc(calibreSheet.outcome)}</h3><p>${esc(p.outcome)}</p></div>
    </section>
    <section class="cs-metrics" aria-labelledby="cs-metrics-title">
      <h2 id="cs-metrics-title" class="eng-label">${esc(calibreSheet.measured)}</h2>
      <ul>${p.metrics
        .map(
          (m) => `<li class="subdial" style="--v:${Math.min(1, m.value / m.max)}">
        <svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><circle r="44" class="subdial__ring"/><g class="subdial__ticks"></g><line class="subdial__hand" x1="0" y1="8" x2="0" y2="-38"/><circle r="3" class="subdial__pin"/><text class="subdial__scale" x="-29" y="50">0</text><text class="subdial__scale" x="29" y="50">${figure(m.max)}</text></svg>
        <p class="subdial__value"><b>${figure(m.value)}</b>${esc(m.unit)}</p><p class="subdial__label">${esc(m.label)}</p></li>`,
        )
        .join('')}</ul>
    </section>
    <section class="cs-gallery" aria-labelledby="cs-gallery-title">
      <h2 id="cs-gallery-title" class="eng-label">${esc(calibreSheet.plaques)}</h2>
      <ul>${p.gallery
        .map(
          (g, k) =>
            `<li class="plaque" style="--k:${k}"><figure><div class="plaque__enamel" data-plaque="${k}" role="img" aria-label="${esc(g)}"></div><figcaption><span>${pad(k + 1)}</span> ${esc(g)}</figcaption></figure></li>`,
        )
        .join('')}</ul>
    </section>
    <p class="cs-enquire">${esc(calibreSheet.enquire)} <a href="mailto:${esc(person.email)}">${esc(person.email)}</a></p>
    <nav class="cs-nav" aria-label="${esc(calibreSheet.nav)}">
      <a class="link-arrow" href="/" data-link data-back${fi >= 0 ? ` data-wheel="${fi}"` : ''}><span aria-hidden="true">←</span> ${esc(calibreSheet.back)}</a>
      <a class="link-arrow cs-nav__next" href="/calibre/${next.slug}" data-link>${esc(calibreSheet.next)} ${esc(next.client)} <span aria-hidden="true">→</span></a>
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
