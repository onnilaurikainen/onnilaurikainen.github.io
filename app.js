/* Onni – profiilisivusto. Renderöi sisällön content.json-tiedostosta. Ei riippuvuuksia. */
(() => {
  'use strict';

  const LANGS = ['fi', 'en'];
  const STORAGE_KEY = 'onni.lang';
  const SECTIONS = ['education', 'experience', 'ai', 'projects', 'skills', 'about', 'contact'];
  // [TIETO PUUTTUU], [TIETO PUUTTUU: kuvaus], [MISSING], [MISSING: description]
  const MISSING_SRC = '\\[(?:TIETO PUUTTUU|MISSING)[^\\]]*\\]';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // GoatCounter-sivustokoodi (esim. 'onnilaurikainen' → onnilaurikainen.goatcounter.com).
  // Tyhjä = ei kävijätilastoja. Lasketaan vain julkisella https-sivulla, ei paikallisesti.
  const GOATCOUNTER = 'onnilaurikainen';

  let content = null;
  let lang = 'fi';
  let spy = null;
  let missingIndex = -1;
  let heroArtHide = null;

  /* ---------- Asetukset ---------- */

  const storage = {
    get() { try { return window.localStorage.getItem(STORAGE_KEY); } catch (e) { return null; } },
    set(v) { try { window.localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* esim. yksityinen tila */ } }
  };

  function initialLang() {
    let fromUrl = null;
    try { fromUrl = new URLSearchParams(window.location.search).get('lang'); } catch (e) { /* ohita */ }
    if (LANGS.includes(fromUrl)) return fromUrl;
    const saved = storage.get();
    if (LANGS.includes(saved)) return saved;
    const prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (const p of prefs) {
      const code = String(p).toLowerCase().slice(0, 2);
      if (LANGS.includes(code)) return code;
    }
    return 'en';
  }

  /* ---------- Sisällön lataus ---------- */

  // http(s): luetaan content.json. file://: selaimet estävät fetchin, joten käytetään content.js-kopiota.
  function loadContent() {
    if (window.location.protocol !== 'file:') {
      return fetch('content.json', { cache: 'no-cache' }).then((r) => {
        if (!r.ok) throw new Error('content.json: HTTP ' + r.status);
        return r.json();
      });
    }
    return new Promise((resolve, reject) => {
      if (window.CONTENT) { resolve(window.CONTENT); return; }
      const s = document.createElement('script');
      s.src = 'content.js';
      s.onload = () => (window.CONTENT ? resolve(window.CONTENT) : reject(new Error('content.js: window.CONTENT puuttuu')));
      s.onerror = () => reject(new Error('content.js ei latautunut'));
      document.head.appendChild(s);
    });
  }

  /* ---------- DOM-apurit ---------- */

  const isMissing = (v) => typeof v !== 'string' || v.trim() === '' || new RegExp(MISSING_SRC).test(v);
  const hasText = (v) => typeof v === 'string' && v.trim() !== '';

  // Teksti → solmut. Puuttuvat kohdat kääritään <mark class="missing">-elementtiin.
  function rich(value) {
    const frag = document.createDocumentFragment();
    const str = String(value);
    const re = new RegExp(MISSING_SRC, 'g');
    let last = 0;
    let m;
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) frag.append(str.slice(last, m.index));
      const mark = document.createElement('mark');
      mark.className = 'missing';
      mark.tabIndex = -1;
      mark.textContent = m[0];
      frag.append(mark);
      last = m.index + m[0].length;
    }
    if (last < str.length) frag.append(str.slice(last));
    return frag;
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false || child === '') continue;
      node.append(typeof child === 'string' || typeof child === 'number' ? rich(child) : child);
    }
    return node;
  }

  function arrowIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M5 11 11 5M6 5h5v5');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.75');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
    return svg;
  }

  // Painike-linkki. Jos osoite puuttuu, näytetään ei-klikattava, korostettu paikka.
  function actionLink(href, label, cls, external) {
    if (isMissing(href)) {
      return el('span', { class: `btn ${cls} is-missing`, 'aria-disabled': 'true' }, label, ' ', href || '[TIETO PUUTTUU]');
    }
    const attrs = { class: `btn ${cls}`, href };
    if (external) { attrs.target = '_blank'; attrs.rel = 'noopener noreferrer'; }
    return el('a', attrs, label, external ? arrowIcon() : null);
  }

  const tel = (phone) => 'tel:' + String(phone).replace(/[^\d+]/g, '');
  const lines = (v) => (Array.isArray(v) ? v.map((x) => el('span', { class: 'line' }, x)) : v);

  const mailto = (email) => (isMissing(email) ? email : 'mailto:' + email.trim());

  function section(id, index, data, body) {
    return el('section', { class: 'block', id, 'aria-labelledby': id + '-title' },
      el('div', { class: 'block-head' },
        el('span', { class: 'block-num', 'aria-hidden': 'true' }, String(index).padStart(2, '0')),
        el('h2', { id: id + '-title' }, data.title),
        hasText(data.intro) ? el('p', { class: 'block-intro' }, data.intro) : null
      ),
      el('div', { class: 'block-body' }, body)
    );
  }

  /* ---------- Etusivun taustakuvio: teknologia, liiketoiminta, ihmiset ---------- */

  function svgEl(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
    children.flat(Infinity).forEach((c) => node.append(c));
    return node;
  }

  // Pienet viivakuvakkeet nimilappuihin
  const ART_ICONS = {
    people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19a5.5 5.5 0 0 1 11 0M16 11a2.5 2.5 0 1 0 0-5M17 14.2a4.6 4.6 0 0 1 3.5 4.8',
    business: 'M4 19h16M6.5 16v-4M11 16V8.5M15.5 16v-6M4.5 10.5 9.5 6l4 3 6-5M16 4h3.5v3.5',
    tech: 'M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13'
  };

  function artIcon(key) {
    return svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
      svgEl('path', { d: ART_ICONS[key] }));
  }

  // Kolme toisiaan leikkaavaa ympyrää; niiden yhteinen alue korostetaan.
  function heroArt(labels) {
    const L = labels || {};
    const R = 116;
    const C = [
      { key: 'people', cx: 220, cy: 150, dur: 22 },
      { key: 'business', cx: 162, cy: 250, dur: 28 },
      { key: 'tech', cx: 278, cy: 250, dur: 25 }
    ];
    const circle = (c, extra) => svgEl('circle', Object.assign({ cx: c.cx, cy: c.cy, r: R }, extra || {}));
    const defs = svgEl('defs', null,
      svgEl('radialGradient', { id: 'art-fill', cx: '50%', cy: '50%', r: '50%' },
        svgEl('stop', { offset: '0%', class: 'art-stop-in' }),
        svgEl('stop', { offset: '100%', class: 'art-stop-out' })),
      C.map((c, i) => svgEl('clipPath', { id: 'art-clip-' + i }, circle(c))));

    const svg = svgEl('svg', { viewBox: '0 0 440 420', focusable: 'false', 'aria-hidden': 'true' },
      defs,
      svgEl('circle', { class: 'art-orbit', cx: 220, cy: 216, r: 196 }),
      svgEl('circle', { class: 'art-orbit art-orbit-2', cx: 220, cy: 216, r: 172 }),
      C.map((c, i) => svgEl('g', { class: 'art-c art-c' + (i + 1), 'data-key': c.key },
        circle(c, { class: 'art-disc', fill: 'url(#art-fill)' }),
        svgEl('g', { class: 'art-spin', style: `transform-origin:${c.cx}px ${c.cy}px;animation-duration:${c.dur}s` },
          svgEl('circle', { class: 'art-sat', cx: c.cx, cy: c.cy - R, r: 4 })))),
      // Kahden ympyrän leikkaukset hieman tummempina, kolmen yhteinen alue korostusvärillä
      svgEl('g', { class: 'art-overlap' },
        svgEl('g', { 'clip-path': 'url(#art-clip-0)' }, circle(C[1], { class: 'art-pair' }), circle(C[2], { class: 'art-pair' })),
        svgEl('g', { 'clip-path': 'url(#art-clip-1)' }, circle(C[2], { class: 'art-pair' })),
        svgEl('g', { 'clip-path': 'url(#art-clip-0)' },
          svgEl('g', { 'clip-path': 'url(#art-clip-1)' }, circle(C[2], { class: 'art-core-fill', 'data-key': 'core' })))),
      svgEl('g', { class: 'art-core' },
        svgEl('circle', { class: 'art-ring', cx: 220, cy: 194, r: 9 }),
        svgEl('circle', { class: 'art-dot', cx: 220, cy: 194, r: 3.5 })));

    const badge = (key, cls) => el('button', {
      type: 'button', class: 'art-badge ' + cls, 'data-key': key,
      'aria-expanded': 'false', 'aria-controls': 'art-pop'
    },
      el('span', { class: 'art-badge-icon', 'aria-hidden': 'true' }, artIcon(key)),
      el('span', null, L[key] || ''));

    return el('div', { class: 'hero-art' },
      svg,
      badge('people', 'b-people'),
      badge('business', 'b-business'),
      badge('tech', 'b-tech'),
      hasText(L.core)
        ? el('button', { type: 'button', class: 'art-core-label', 'data-key': 'core', 'aria-expanded': 'false', 'aria-controls': 'art-pop' }, L.core)
        : null,
      hasText(L.hint) ? el('p', { class: 'art-hint' }, L.hint) : null,
      el('div', { class: 'art-pop', id: 'art-pop', role: 'region', 'aria-live': 'polite', hidden: true },
        el('p', { class: 'art-pop-title' }),
        el('ul', { class: 'art-pop-list' }),
        el('a', { class: 'art-pop-link', href: '#' }),
        el('button', { type: 'button', class: 'art-pop-close', 'aria-label': L.close || 'Close' }, '×')));
  }

  // Kuvion kohdat avaavat lyhyen tiivistelmän: hiiri vie päälle, napautus/klikkaus kiinnittää.
  function setupHeroArt() {
    const art = document.querySelector('.hero-art');
    if (!art) return;
    const L = content[lang].ui.heroArt || {};
    const data = { labels: L, details: L.details || {} };
    const pop = art.querySelector('.art-pop');
    const buttons = () => art.querySelectorAll('button[data-key]');
    let current = null;
    let pinned = false;
    let lastButton = null;

    function show(key, pin) {
      const d = data.details && data.details[key];
      if (!d) return;
      current = key;
      pinned = pin;
      art.dataset.active = key;
      pop.dataset.key = key;
      pop.querySelector('.art-pop-title').textContent = data.labels[key] || '';
      pop.querySelector('.art-pop-list').replaceChildren(...(d.points || []).map((t) => el('li', null, t)));
      const link = pop.querySelector('.art-pop-link');
      link.textContent = d.link + ' →';
      link.setAttribute('href', d.href);
      pop.hidden = false;
      buttons().forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.key === key)));
    }
    function hide() {
      current = null;
      pinned = false;
      delete art.dataset.active;
      pop.hidden = true;
      buttons().forEach((b) => b.setAttribute('aria-expanded', 'false'));
    }

    const keyOf = (t) => { const n = t.closest('[data-key]'); return n && art.contains(n) ? n.dataset.key : null; };
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    let leaveTimer = 0;
    art.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || !finePointer.matches) return;
      clearTimeout(leaveTimer);
      if (pinned) return;
      const key = keyOf(e.target);
      if (key && key !== current) show(key, false);
    });
    art.addEventListener('pointerout', (e) => {
      if (e.pointerType !== 'mouse' || pinned) return;
      if (e.relatedTarget && art.contains(e.relatedTarget) && keyOf(e.relatedTarget)) return;
      if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.art-pop')) return;
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => { if (!pinned) hide(); }, 350);
    });
    art.addEventListener('click', (e) => {
      if (e.target.closest('.art-pop-close')) { hide(); if (lastButton) lastButton.focus(); return; }
      if (e.target.closest('.art-pop')) { if (e.target.closest('a')) hide(); return; }
      const key = keyOf(e.target);
      if (!key) return;
      const btn = e.target.closest('button[data-key]');
      if (btn) lastButton = btn;
      if (current === key && pinned) hide();
      else show(key, true);
    });
    art.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && current) { hide(); if (lastButton) lastButton.focus(); }
    });
    heroArtHide = () => { if (current) hide(); };
  }

  /* ---------- Osiot ---------- */

  function renderHero(c) {
    const h = c.hero;
    const photo = h.photo && hasText(h.photo.src)
      ? el('figure', { class: 'hero-photo' },
          el('img', { src: h.photo.src, alt: h.photo.alt || '', width: 320, height: 400, decoding: 'async' }))
      : null;
    return el('section', { class: 'hero' + (photo ? ' has-photo' : ''), id: 'top', 'aria-labelledby': 'hero-title' },
      el('div', { class: 'hero-text' },
        el('p', { class: 'eyebrow' }, h.eyebrow),
        el('h1', { id: 'hero-title' }, h.name),
        hasText(h.lead) ? el('p', { class: 'lead' }, h.lead) : null,
        // Isolla näytöllä kuvio on oikeassa yläkulmassa, puhelimessa omana lohkonaan iskulauseen alla
        photo ? null : heroArt(c.ui.heroArt),
        (Array.isArray(h.summary) ? h.summary : [h.summary]).filter(hasText).map((t) => el('p', { class: 'summary' }, t)),
        el('div', { class: 'actions' },
          hasText(c.contact.cv)
            ? el('a', { class: 'btn btn-primary', href: c.contact.cv, download: '', type: 'application/pdf' }, c.ui.cvLabel)
            : null,
          actionLink(mailto(c.contact.email), h.emailLabel, hasText(c.contact.cv) ? 'btn-secondary' : 'btn-primary', false),
          hasText(c.contact.phone) ? actionLink(tel(c.contact.phone), c.contact.phone, 'btn-secondary', false) : null,
          actionLink(c.contact.linkedin, h.linkedinLabel, 'btn-secondary', true)
        ),
        Array.isArray(c.ui.quick) && c.ui.quick.length
          ? el('nav', { class: 'quick', 'aria-label': c.ui.quickLabel },
              el('span', { class: 'quick-label', 'aria-hidden': 'true' }, c.ui.quickLabel),
              el('ul', null, c.ui.quick.map((id) => el('li', null, el('a', { href: '#' + id }, c.ui.nav[id])))))
          : null,
        el('dl', { class: 'facts' },
          (h.facts || []).map((f) => el('div', null, el('dt', null, f.label), el('dd', null,
            hasText(f.status) ? el('span', { class: 'status' }, el('span', { class: 'status-dot', 'aria-hidden': 'true' }), f.status) : null,
            lines(f.value)))))
      ),
      photo
    );
  }

  function renderAchievements(data) {
    return el('ol', { class: 'stats' },
      data.items.map((a) => el('li', { class: 'stat' },
        el('p', { class: 'stat-value' }, el('span', null, a.value), el('span', { class: 'stat-unit' }, a.unit)),
        el('p', { class: 'stat-label' }, a.label)
      )));
  }

  function renderProjects(data, ui) {
    const keys = ['problem', 'role', 'solution', 'features', 'result', 'learned'];
    const has = (p, k) => (Array.isArray(p[k]) ? p[k].length > 0 : hasText(p[k]));
    const value = (v) => (Array.isArray(v) ? el('ul', { class: 'tl-bullets' }, v.map((x) => el('li', null, x))) : v);
    return el('div', { class: 'projects' },
      data.items.map((p) => el('article', { class: 'project' },
        el('header', { class: 'project-head' },
          el('h3', null, p.title),
          hasText(p.meta) ? el('p', { class: 'project-meta' }, p.meta) : null,
          stats(p.stats),
          hasText(p.summary) ? el('p', { class: 'project-summary' }, p.summary) : null,
          p.tags && p.tags.length ? el('ul', { class: 'tags' }, p.tags.map((t) => el('li', null, t))) : null
        ),
        el('div', { class: 'project-actions' },
          p.image && hasText(p.image.src)
            ? el('details', { class: 'project-more project-shots' },
                el('summary', { class: 'btn btn-secondary btn-small' },
                  el('span', { class: 'when-closed' }, ui.shotShow), el('span', { class: 'when-open' }, ui.shotHide)),
                el('figure', { class: 'project-shot' },
                  el('a', { href: p.image.src, target: '_blank', rel: 'noopener' },
                    el('img', { src: p.image.src, alt: p.image.alt || '', width: p.image.width || null, height: p.image.height || null, loading: 'lazy', decoding: 'async' })),
                  hasText(p.image.caption) ? el('figcaption', null, p.image.caption) : null))
            : null,
          el('details', { class: 'project-more' },
            el('summary', { class: 'btn btn-secondary btn-small' },
              el('span', { class: 'when-closed' }, ui.projectMore), el('span', { class: 'when-open' }, ui.projectLess)),
            el('dl', { class: 'pfacts' },
              keys.filter((k) => has(p, k)).map((k) => el('div', { class: Array.isArray(p[k]) ? 'wide' : null },
                el('dt', null, ui.projectLabels[k]), el('dd', null, value(p[k])))))
          )
        ),
        p.links && p.links.length
          ? el('div', { class: 'project-links' }, p.links.map((l) => actionLink(l.href, l.label, 'btn-secondary btn-small', true)))
          : null
      )));
  }

  function stats(list) {
    return list && list.length
      ? el('ul', { class: 'tl-stats' }, list.map((x) => el('li', null, el('strong', { class: String(x.value).length > 7 ? 'is-text' : null }, x.value), el('span', null, x.label))))
      : null;
  }

  function timelineItem(x, title, ui) {
    return el('li', { class: 'tl-item' + (x.current ? ' is-current' : '') },
      hasText(x.period) || x.current
        ? el('p', { class: 'tl-period' }, x.period || '', x.current ? el('span', { class: 'badge' }, ui.current) : null)
        : null,
      el('h3', null, title),
      hasText(x.org) ? el('p', { class: 'tl-org' }, x.org, hasText(x.place) ? el('span', { class: 'place' }, ' · ', x.place) : null) : null,
      stats(x.stats),
      (x.desc || []).map((d) => el('p', { class: 'tl-desc' }, d)),
      x.highlight && hasText(x.highlight.text)
        ? el('div', { class: 'tl-highlight' }, el('p', { class: 'label' }, x.highlight.label), el('p', null, x.highlight.text))
        : null,
      (x.descAfter || []).map((d) => el('p', { class: 'tl-desc' }, d)),
      x.bullets && x.bullets.length ? el('ul', { class: 'tl-bullets' }, x.bullets.map((b) => el('li', null, b))) : null,
      hasText(x.learned) ? el('p', { class: 'tl-learned' }, el('strong', null, ui.learned + ' '), x.learned) : null,
      x.tags && x.tags.length ? el('ul', { class: 'tags' }, x.tags.map((t) => el('li', null, t))) : null
    );
  }

  function renderExperience(data, ui) {
    return [
      el('ol', { class: 'timeline' }, data.items.map((x) => timelineItem(x, x.role, ui))),
      hasText(data.note) ? el('p', { class: 'note' }, data.note) : null
    ];
  }

  function renderEducation(data, ui) {
    return el('ol', { class: 'timeline' }, data.items.map((x) => timelineItem(x, x.title, ui)));
  }

  function renderAI(data) {
    return [
      el('div', { class: 'ai-grid' },
        data.items.map((i) => el('article', { class: 'ai-card' }, el('h3', null, i.title), el('p', null, i.text)))),
      data.view && hasText(data.view.text)
        ? el('aside', { class: 'ai-view' }, el('h3', null, data.view.title), el('p', null, data.view.text))
        : null,
      data.tools && data.tools.length
        ? el('div', { class: 'ai-tools' }, el('h3', { class: 'sub-h' }, data.toolsTitle),
            el('ul', { class: 'tags' }, data.tools.map((t) => el('li', null, t))))
        : null
    ];
  }

  // Taulukon sarakeotsikot; ruudunlukija saa saman tiedon riveiltä, joten otsikkorivi piilotetaan siltä.
  const heads = (h) => (h && h.length ? el('li', { class: 'list-head', 'aria-hidden': 'true' }, h.map((t) => el('span', null, t))) : null);

  function renderSkills(data) {
    const groups = data.groups.map((g) => el('div', { class: 'skill-group' },
      el('h3', { class: 'sub-h' }, g.title),
      el('ul', { class: 'skill-list' },
        heads(g.heads || data.heads),
        g.items.map((s) => el('li', null, el('span', { class: 'skill-name' }, s.name), el('span', { class: 'skill-proof' }, s.proof))))
    ));
    const langs = el('div', { class: 'skill-group' },
      el('h3', { class: 'sub-h' }, data.languagesTitle),
      el('ul', { class: 'lang-list' },
        heads(data.languageHeads),
        data.languages.map((l) => {
          const score = Math.max(0, Math.min(4, Number(l.score) || 0));
          const dots = el('span', { class: 'dots', 'aria-hidden': 'true' },
            [1, 2, 3, 4].map((i) => el('span', { class: i <= score ? 'on' : null })));
          return el('li', null, el('span', { class: 'lang-name' }, l.name), el('span', { class: 'lang-level' }, l.level), dots);
        }))
    );
    return el('div', { class: 'skills' }, groups, langs);
  }

  function renderAbout(data) {
    return [
      el('div', { class: 'prose' }, data.paragraphs.map((p) => el('p', null, p))),
      aboutList(data.leadershipTitle, data.leadership, 'is-wide'),
      aboutList(data.interestsTitle, data.interests)
    ];
  }

  function aboutList(title, items, cls) {
    if (!items || !items.length) return null;
    return el('div', { class: 'about-list' + (cls ? ' ' + cls : '') },
      hasText(title) ? el('h3', { class: 'sub-h' }, title) : null,
      el('ul', { class: 'interests' },
        items.map((i) => el('li', null, el('strong', null, i.name),
          (Array.isArray(i.detail) ? i.detail : [i.detail]).filter(hasText).map((d) => el('span', null, d))))));
  }

  function renderContact(data, ui) {
    const L = data.labels;
    const emailNode = isMissing(data.email)
      ? el('p', { class: 'contact-email' }, data.email)
      : el('a', { class: 'contact-email', href: mailto(data.email) }, data.email.trim());
    const linkedinNode = isMissing(data.linkedin)
      ? el('span', null, data.linkedin)
      : el('a', { href: data.linkedin, target: '_blank', rel: 'noopener noreferrer' }, data.linkedinText || data.linkedin);
    return [
      hasText(data.intro) ? el('p', { class: 'contact-intro' }, data.intro) : null,
      emailNode,
      el('dl', { class: 'contact-list' },
        hasText(data.phone)
          ? el('div', null, el('dt', { class: 'label' }, L.phone), el('dd', null, el('a', { href: tel(data.phone) }, data.phone)))
          : null,
        el('div', null, el('dt', { class: 'label' }, L.linkedin), el('dd', null, linkedinNode)),
        hasText(data.cv)
          ? el('div', null, el('dt', { class: 'label' }, L.cv),
              el('dd', null, el('a', { class: 'btn btn-secondary btn-small', href: data.cv, download: '', type: 'application/pdf' }, ui.cvLabel)))
          : null,
        el('div', null, el('dt', { class: 'label' }, L.location), el('dd', null, data.location)),
        el('div', null, el('dt', { class: 'label' }, L.references), el('dd', null, data.references))
      )
    ];
  }

  /* ---------- Sivun kokoaminen ---------- */

  function setMeta(selector, attr, value) {
    const node = document.head.querySelector(selector);
    if (node && hasText(value)) node.setAttribute(attr, value);
  }

  function updateChrome(c) {
    const ui = c.ui;
    document.documentElement.lang = lang;
    document.title = c.meta.title;
    setMeta('meta[name="description"]', 'content', c.meta.description);
    setMeta('meta[property="og:title"]', 'content', c.meta.title);
    setMeta('meta[property="og:description"]', 'content', c.meta.description);
    setMeta('meta[property="og:locale"]', 'content', c.meta.ogLocale);
    setMeta('meta[property="og:locale:alternate"]', 'content', lang === 'fi' ? 'en_US' : 'fi_FI');

    document.getElementById('skip-link').textContent = ui.skip;
    document.getElementById('nav').setAttribute('aria-label', ui.navLabel);
    document.getElementById('lang-group').setAttribute('aria-label', ui.langGroup);
    document.querySelectorAll('#lang-group button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });

    const navList = document.getElementById('nav-list');
    navList.replaceChildren(
      ...SECTIONS.map((id) => el('li', null, el('a', { href: '#' + id }, ui.nav[id]))),
      hasText(c.contact.cv)
        ? el('li', { class: 'nav-cv' }, el('a', { href: c.contact.cv, download: '', type: 'application/pdf', 'aria-label': ui.cvLabel },
            el('span', { class: 'cv-short', 'aria-hidden': 'true' }, 'CV'),
            el('span', { class: 'cv-long', 'aria-hidden': 'true' }, ui.cvLabel)))
        : ''
    );
    setMenu(false);
    const top = document.getElementById('to-top');
    top.setAttribute('aria-label', ui.toTop);
    top.setAttribute('title', ui.toTop);

    document.getElementById('footer').replaceChildren(el('p', null, GOATCOUNTER ? ui.footerAnalytics : ui.footer));
  }

  function render() {
    const c = content[lang];
    const ui = c.ui;

    // Säilytä lukukohta kielenvaihdossa: sama osio pysyy samalla kohdalla ruutua.
    let anchorId = null;
    let anchorTop = 0;
    if (window.scrollY > 0) {
      for (const s of document.querySelectorAll('main > section[id]')) {
        const r = s.getBoundingClientRect();
        if (r.bottom > 80) { anchorId = s.id; anchorTop = r.top; break; }
      }
    }

    updateChrome(c);

    const builders = {
      achievements: () => renderAchievements(c.achievements),
      ai: () => renderAI(c.ai),
      projects: () => renderProjects(c.projects, ui),
      experience: () => renderExperience(c.experience, ui),
      education: () => renderEducation(c.education, ui),
      skills: () => renderSkills(c.skills),
      about: () => renderAbout(c.about),
      contact: () => renderContact(c.contact, ui)
    };
    const main = document.getElementById('main');
    main.replaceChildren(
      renderHero(c),
      ...SECTIONS.map((id, i) => section(id, i + 1, c[id], builders[id]()))
    );

    if (anchorId) {
      const target = document.getElementById(anchorId);
      if (target) window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - anchorTop, behavior: 'instant' });
    }

    setupScrollSpy();
    setupHeroArt();
    updateMissing(ui);
  }

  /* ---------- Puuttuvat tiedot ---------- */

  function updateMissing(ui) {
    const marks = document.querySelectorAll('main mark.missing');
    const pill = document.getElementById('missing-pill');
    missingIndex = -1;
    document.body.classList.toggle('has-missing', marks.length > 0);
    if (!marks.length) { pill.hidden = true; return; }
    document.getElementById('missing-text').textContent = ui.missingCount.replace('{n}', marks.length);
    document.getElementById('missing-next').textContent = ui.missingNext;
    pill.hidden = false;
  }

  function showNextMissing() {
    const marks = document.querySelectorAll('main mark.missing');
    if (!marks.length) return;
    missingIndex = (missingIndex + 1) % marks.length;
    const m = marks[missingIndex];
    m.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    m.focus({ preventScroll: true });
    m.classList.remove('pulse');
    void m.offsetWidth; // käynnistä animaatio uudelleen
    m.classList.add('pulse');
  }

  /* ---------- Navigaation korostus ---------- */

  function setupScrollSpy() {
    if (spy) spy.disconnect();
    if (!('IntersectionObserver' in window)) return;
    const links = new Map();
    document.querySelectorAll('#nav-list a').forEach((a) => links.set(a.getAttribute('href').slice(1), a));
    spy = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a, id) => {
          if (id === e.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      }
    }, { rootMargin: '-35% 0px -60% 0px' });
    SECTIONS.forEach((id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  function onScroll() {
    document.getElementById('topbar').classList.toggle('is-scrolled', window.scrollY > 8);
    document.getElementById('to-top').classList.toggle('is-visible', window.scrollY > window.innerHeight * 1.2);
  }

  /* ---------- Mobiilivalikko ---------- */

  const menuQuery = window.matchMedia('(max-width: 1060px)');

  function setMenu(open) {
    const btn = document.getElementById('menu-toggle');
    const nav = document.getElementById('nav');
    const ui = content ? content[lang].ui : null;
    btn.setAttribute('aria-expanded', String(open));
    if (ui) btn.setAttribute('aria-label', open ? ui.menuClose : ui.menuOpen);
    nav.classList.toggle('is-open', open);
    document.getElementById('topbar').classList.toggle('menu-open', open);
  }

  function setupMenu() {
    const btn = document.getElementById('menu-toggle');
    const nav = document.getElementById('nav');
    btn.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setMenu(false); btn.focus(); }
    });
    document.addEventListener('click', (e) => {
      if (btn.getAttribute('aria-expanded') === 'true' && !e.target.closest('#topbar')) setMenu(false);
    });
    const onChange = () => { if (!menuQuery.matches) setMenu(false); };
    if (menuQuery.addEventListener) menuQuery.addEventListener('change', onChange);
    else if (menuQuery.addListener) menuQuery.addListener(onChange);

    document.getElementById('to-top').addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      document.getElementById('main').focus({ preventScroll: true });
    });
  }

  /* ---------- Kävijätilastot (GoatCounter, ei evästeitä) ---------- */

  function setupAnalytics() {
    if (!GOATCOUNTER || window.location.protocol !== 'https:') return;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.dataset.goatcounter = 'https://' + GOATCOUNTER + '.goatcounter.com/count';
    document.head.appendChild(s);
    // CV-lataukset omana tapahtumanaan
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href$=".pdf"]');
      if (a && window.goatcounter && typeof window.goatcounter.count === 'function') {
        window.goatcounter.count({ path: 'cv-lataus', title: 'CV ladattu', event: true });
      }
    });
  }

  /* ---------- Käynnistys ---------- */

  function setLang(next) {
    if (!LANGS.includes(next) || next === lang) return;
    lang = next;
    storage.set(lang);
    render();
  }

  function init() {
    lang = initialLang();
    document.documentElement.lang = lang;

    document.querySelectorAll('#lang-group button').forEach((b) => {
      b.addEventListener('click', () => setLang(b.dataset.lang));
    });
    document.getElementById('missing-next').addEventListener('click', showNextMissing);
    setupMenu();
    setupAnalytics();
    document.addEventListener('click', (e) => {
      if (heroArtHide && !e.target.closest('.hero-art')) heroArtHide();
    });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('beforeprint', () => document.querySelectorAll('details.project-more').forEach((d) => { d.open = true; }));
    onScroll();

    loadContent()
      .then((data) => {
        if (!data || !data.fi || !data.en) throw new Error('content: fi/en puuttuu');
        content = data;
        render();
        if (window.location.hash) {
          const t = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
          if (t) t.scrollIntoView();
        }
      })
      .catch((err) => {
        console.error(err);
        document.getElementById('main').replaceChildren(
          el('p', { class: 'load-error' },
            'Sisällön lataus epäonnistui. Avaa sivu paikallisen palvelimen kautta tai tarkista content.json / content.js. ',
            '— Could not load content.')
        );
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
