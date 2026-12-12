(() => {
  const pages = [...document.querySelectorAll('main > section,main > article')];
  const cover = document.getElementById('cover');
  const directory = document.getElementById('directory');
  const stackPage = document.getElementById('stack');
  const viewer = document.getElementById('evidenceViewer');
  const caption = document.getElementById('evidenceCaption');
  const image = document.getElementById('evidenceImage');
  const strip = viewer.querySelector('.viewer-strip');
  const siteHead = document.querySelector('.site-head');
  const filters = [...document.querySelectorAll('.filters a')];
  const projects = [...directory.querySelectorAll('.project-item')];
  const collections = [...directory.querySelectorAll('.catalog-group')];
  const originalTitle = document.title;
  let images = [];
  let position = 0;
  let opener;

  const localized = el => (el?.querySelector(document.documentElement.lang === 'th' ? '.th' : '.en') || el)?.textContent.trim() || '';

  function setLang(lang) {
    document.documentElement.lang = lang;
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    const current = pages.find(p => !p.hidden && p !== cover && p !== directory);
    document.title = current ? localized(current.querySelector('h1')) + ' — Maythas Bodkennari' : originalTitle;
  }

  let saved;
  try { saved = localStorage.getItem('portfolio-lang'); } catch {}
  setLang(saved === 'th' || (!saved && navigator.language.startsWith('th')) ? 'th' : 'en');
  for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => {
    setLang(b.dataset.lang);
    try { localStorage.setItem('portfolio-lang', b.dataset.lang); } catch {}
  };

  // Motion capability & bi-directional scroll choreography state (Option 2: Mission Control).
  const REVEAL_SELECTOR = [
    '.splash',
    '.section-line',
    '#directory > .filters',
    '.catalog-group > header',
    '.project-item',
    '#stack > h1',
    '.stack-lead',
    '.stack-metric',
    '.stack-block-head',
    '.stack-pipe-card',
    '.stack-group-head',
    '.stack-tile',
    '.stack-items',
    '.case-hero:not(:has(.case-intro, .case-media))',
    '.case-intro',
    '.case-media',
    '.design-links',
    '.system-map > h2',
    '.system-map dl > div',
    '.architecture > h2',
    '.tech-grid > div',
    '.ops-evidence-head',
    '.ops-evidence-block > h2',
    '.ops-shot-card',
    '.ops-shot-grid > figure',
    '.ops-shot-grid > a',
    '.guide-quad-card',
    '.guide-quad-grid > figure',
    '.guide-quad-grid > a',
    '.study-note',
    '.workflow-links',
    '.mh-systemflow:not(:has(.mh-step))',
    '.mh-flow-head',
    '.mh-step',
    '.atlas-title',
    '.platform-card',
    '.chart-report > h2',
    '.chart-report figure',
    '.tm-phone',
    '.deep',
    '.end-links',
    '#profile > img',
    '#profile > div',
    '#engineering h1',
    '.note > h1',
    '.notes-index a',
    '.case-row',
    '#journey h1',
    '.journey-head',
    '.section-header',
    '.step-card',
    '.timeline li',
    '.cert-card',
    '.extra-certs-bar',
    '#contact .location',
    '#contact h1',
    '#contact .contact-links a'
  ].join(', ');

  const HEADER_REVEAL_SELECTOR = [
    '.section-line',
    '.catalog-group > header',
    '#stack > h1',
    '.stack-lead',
    '.stack-intro',
    '.stack-block-head',
    '.stack-group-head',
    '.ops-evidence-head',
    '.ops-evidence-block > h2',
    '.mh-flow-head',
    '.atlas-title',
    '.case-intro',
    '.system-map > h2',
    '.architecture > h2',
    '.chart-report > h2',
    '#engineering h1',
    '.note > h1',
    '#journey h1',
    '.journey-head',
    '.section-header',
    '#contact h1'
  ].join(', ');

  const SECTION_FOCUS_SELECTOR = [
    '#cover',
    '.catalog-group',
    '.stack-pipelines',
    '.stack-group',
    '.ops-evidence-block',
    '.case-hero',
    '.screen-atlas',
    '.system-map',
    '.architecture',
    '.mh-systemflow',
    '.chart-report',
    '#profile',
    '#engineering',
    '#journey',
    '#journey-timeline',
    '#journey-credentials',
    '#contact'
  ].join(', ');

  const SPOTLIGHT_SELECTOR = [
    '.stack-pipe-card',
    '.project-item',
    '.cover-stage',
    '.splash',
    '.ops-shot-card',
    '.ops-shot-grid > figure',
    '.ops-shot-grid > a',
    '.guide-quad-card',
    '.guide-quad-grid > figure',
    '.guide-quad-grid > a',
    '.stack-tile',
    '.platform-card',
    '.cert-card',
    '.step-card'
  ].join(', ');

  const REVEAL_ANIMATIONS = new Set([
    'cosmicRevealUp',
    'cosmicRevealDown',
    'missionHeaderUp',
    'missionHeaderDown'
  ]);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMotionQuery = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const enterCleanupTimers = new WeakMap();
  const enterCleanupListeners = new WeakMap();
  const revealSafetyTimers = [];
  let motionEnabled = false;
  let lastScrollY = window.scrollY;
  let scrollRaf = 0;
  let scrollStopTimer = 0;
  const spyRegistries = [];

  function clearRevealSafetyTimers() {
    while (revealSafetyTimers.length) clearTimeout(revealSafetyTimers.pop());
  }

  function clearEnteringState(el) {
    clearTimeout(enterCleanupTimers.get(el));
    enterCleanupTimers.delete(el);
    const listener = enterCleanupListeners.get(el);
    if (listener) {
      el.removeEventListener('animationend', listener);
      enterCleanupListeners.delete(el);
    }
    el.classList.remove('is-entering');
  }

  function triggerReveal(el, fromDir, delayMs) {
    clearEnteringState(el);
    el.dataset.revealFrom = fromDir;
    el.style.setProperty('--reveal-delay', delayMs + 'ms');
    el.classList.add('is-visible', 'is-entering');
    if (el !== cover) {
      const onEnd = event => {
        if (event.target !== el || event.pseudoElement) return;
        if (event.animationName && !REVEAL_ANIMATIONS.has(event.animationName)) return;
        clearEnteringState(el);
      };
      enterCleanupListeners.set(el, onEnd);
      el.addEventListener('animationend', onEnd);
    }
    const timeoutMs = el === cover ? delayMs + 1080 : delayMs + 960;
    enterCleanupTimers.set(el, setTimeout(() => clearEnteringState(el), timeoutMs));
  }

  function disarmReveal(el, fromDir) {
    clearEnteringState(el);
    el.dataset.revealFrom = fromDir;
    el.style.setProperty('--reveal-delay', '0ms');
    el.classList.remove('is-visible');
  }

  function getScrollBounds() {
    const vh = window.innerHeight || 850;
    const headerBottom = siteHead ? Math.max(56, siteHead.getBoundingClientRect().bottom) : 68;
    let stickyBottom = headerBottom;
    for (const reg of spyRegistries) {
      if (reg.container.hidden || reg.bar.hidden) continue;
      const r = reg.bar.getBoundingClientRect();
      if (r.height > 0 && r.top <= headerBottom + 24 && r.bottom > stickyBottom) {
        stickyBottom = r.bottom;
      }
    }
    return {
      vh,
      atTop: window.scrollY <= 36,
      // Re-arm once cleanly tucked behind the opaque sticky header (zero visible flicker)
      hideAboveLine: Math.max(20, headerBottom - 6),
      // Trigger upward reveal immediately as elements emerge below the sticky header + spy bar
      revealTopLine: stickyBottom + 10,
      // Trigger downward reveal once entering above bottom margin
      revealBottomLine: vh - 40
    };
  }

  function updateActiveSections() {
    if (!motionEnabled) return;
    const vh = window.innerHeight || 850;
    const focalY = vh * 0.36;
    const atTop = window.scrollY <= 36;
    const nearBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 28;
    const sections = [...document.querySelectorAll(SECTION_FOCUS_SELECTOR)]
      .filter(s => !s.hidden && !s.closest('[hidden]') && s.getBoundingClientRect().height > 0);
    if (!sections.length) return;

    let active = sections[0];
    if (atTop) {
      active = sections[0];
    } else if (nearBottom) {
      active = sections[sections.length - 1];
    } else {
      for (const s of sections) {
        const r = s.getBoundingClientRect();
        if (r.top <= focalY && r.bottom >= 96) active = s;
      }
    }
    for (const s of sections) {
      s.classList.toggle('is-section-active', s === active);
    }
  }

  function evaluateBidirectionalReveals(allowRearm = true, isRouteChange = false) {
    if (!motionEnabled) return;
    const { vh, atTop, hideAboveLine, revealTopLine, revealBottomLine } = getScrollBounds();
    const scrollDir = document.documentElement.dataset.scrollDir || 'down';
    const reveals = document.querySelectorAll('.reveal-ready');
    const entering = [];

    for (const el of reveals) {
      if (el.hidden || el.closest('[hidden]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      if (el.classList.contains('is-visible')) {
        if (!allowRearm || atTop) continue;
        // Guard against 74px entry transform shifting an entering element across its own disarm line
        const enteringNow = el.classList.contains('is-entering');
        const topDisarmLine = enteringNow && el.dataset.revealFrom === 'above' ? hideAboveLine - 110 : hideAboveLine;
        const bottomDisarmLine = enteringNow && el.dataset.revealFrom === 'below' ? vh + 110 : vh + 12;
        if (rect.bottom <= topDisarmLine) {
          disarmReveal(el, 'above');
        } else if (rect.top >= bottomDisarmLine) {
          disarmReveal(el, 'below');
        }
      } else {
        const fromAbove = el.dataset.revealFrom === 'above';
        let shouldEnter = false;
        if (atTop) {
          shouldEnter = rect.top < vh && rect.bottom > 0;
        } else if (!allowRearm) {
          shouldEnter = rect.top < vh - 4 && rect.bottom > hideAboveLine;
        } else if (fromAbove) {
          // Entering while scrolling UP: kick off immediately as the element emerges below sticky bars
          shouldEnter = (rect.bottom > revealTopLine && rect.top < vh - 20)
            || (rect.top >= revealTopLine - 8 && rect.top < vh - 20);
        } else {
          // Entering while scrolling DOWN: trigger cleanly as it enters above the bottom edge
          shouldEnter = rect.top < revealBottomLine && rect.bottom > hideAboveLine;
        }

        if (shouldEnter) {
          entering.push({ el, rect, fromDir: fromAbove ? 'above' : 'below' });
        }
      }
    }

    if (entering.length) {
      // Reverse cascade when scrolling UP so the bottom-most entering cards glide in first
      entering.sort((a, b) => {
        const dy = scrollDir === 'up'
          ? b.rect.top - a.rect.top
          : a.rect.top - b.rect.top;
        if (Math.abs(dy) > 36) return dy;
        return a.rect.left - b.rect.left;
      });

      const rowCounters = new Map();
      const rowOrder = new Map();
      for (const item of entering) {
        const { el, rect, fromDir } = item;
        let delayMs = 0;
        if (!isRouteChange && el !== cover && !el.matches(HEADER_REVEAL_SELECTOR)) {
          const rowKey = Math.round(rect.top / 56);
          if (!rowOrder.has(rowKey)) rowOrder.set(rowKey, rowOrder.size);
          const idx = rowCounters.get(rowKey) || 0;
          rowCounters.set(rowKey, idx + 1);
          delayMs = Math.min(idx * 65 + rowOrder.get(rowKey) * 45, 325);
        }
        triggerReveal(el, fromDir, delayMs);
      }
    }

    updateActiveSections();
  }

  function initMotion() {
    if (reducedMotionQuery.matches) return;
    motionEnabled = true;
    document.documentElement.classList.add('js-motion');
    document.documentElement.dataset.scrollDir = 'down';
  }

  function syncReveals(isRouteChange = false) {
    if (!motionEnabled) return;
    clearRevealSafetyTimers();
    const targets = document.querySelectorAll(REVEAL_SELECTOR);
    const { vh, hideAboveLine } = getScrollBounds();

    for (const el of targets) {
      if (el.hidden || el.closest('[hidden]')) continue;
      if (el.parentElement?.closest('.reveal-ready')) continue;
      if (el.matches(HEADER_REVEAL_SELECTOR)) {
        el.dataset.revealKind = 'header';
      }
      if (!el.classList.contains('reveal-ready')) {
        el.classList.add('reveal-ready');
        const rect = el.getBoundingClientRect();
        el.dataset.revealFrom = rect.bottom <= hideAboveLine ? 'above' : 'below';
      } else if (isRouteChange) {
        const rect = el.getBoundingClientRect();
        if (rect.top >= vh || rect.bottom <= hideAboveLine) {
          disarmReveal(el, rect.bottom <= hideAboveLine ? 'above' : 'below');
        } else if (!el.classList.contains('is-visible')) {
          el.dataset.revealFrom = 'below';
        }
      }
    }

    requestAnimationFrame(() => evaluateBidirectionalReveals(false, isRouteChange));
    revealSafetyTimers.push(
      setTimeout(() => evaluateBidirectionalReveals(false, false), 260),
      setTimeout(() => evaluateBidirectionalReveals(false, false), 700)
    );
  }

  initMotion();
  reducedMotionQuery.addEventListener?.('change', event => {
    if (event.matches) {
      motionEnabled = false;
      clearRevealSafetyTimers();
      clearTimeout(scrollStopTimer);
      document.documentElement.classList.remove('js-motion');
      if (cover) {
        cover.style.removeProperty('--hero-parallax');
        cover.style.removeProperty('--hero-bg-y');
      }
      for (const el of document.querySelectorAll('.reveal-ready')) {
        clearEnteringState(el);
        el.classList.add('is-visible');
      }
    } else if (!motionEnabled) {
      initMotion();
      syncReveals(false);
    }
  });

  // Sticky glassmorphic scroll-spy bars for #directory and #stack.
  function makeSpyPill(indexLabel, enText, thText, targetEl) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cosmic-spy-pill';
    if (indexLabel) {
      const num = document.createElement('span');
      num.className = 'cosmic-spy-num';
      num.textContent = indexLabel;
      btn.append(num);
    }
    const en = document.createElement('span');
    en.className = 'en';
    en.lang = 'en';
    en.textContent = enText;
    const th = document.createElement('span');
    th.className = 'th';
    th.lang = 'th';
    th.textContent = thText;
    btn.append(en, th);
    btn.addEventListener('click', () => {
      if (targetEl.hidden) return;
      targetEl.scrollIntoView({
        behavior: reducedMotionQuery.matches ? 'auto' : 'smooth',
        block: 'start'
      });
    });
    return btn;
  }

  function extractBilingualText(el) {
    const en = el?.querySelector('.en')?.textContent.trim() || el?.textContent.trim() || '';
    const th = el?.querySelector('.th')?.textContent.trim() || en;
    return [en, th];
  }

  function initScrollSpies() {
    if (directory) {
      const groups = [...directory.querySelectorAll('.catalog-group')];
      if (groups.length > 1) {
        const bar = document.createElement('nav');
        bar.className = 'cosmic-section-spy';
        bar.setAttribute('aria-label', 'Directory sections / หมวดผลงาน');
        const entries = groups.map((group, idx) => {
          const [en, th] = extractBilingualText(group.querySelector('header h3'));
          const pill = makeSpyPill(String(idx + 1).padStart(2, '0'), en, th, group);
          bar.append(pill);
          return { section: group, pill };
        });
        const topFilters = directory.querySelector(':scope > .filters');
        if (topFilters) topFilters.after(bar);
        else directory.prepend(bar);
        spyRegistries.push({ container: directory, bar, entries });
      }
    }

    if (stackPage) {
      const showcase = stackPage.querySelector('.stack-showcase');
      if (showcase) {
        const items = [];
        const pipelines = showcase.querySelector('.stack-pipelines');
        if (pipelines) {
          items.push({
            section: pipelines,
            num: '00',
            en: 'Workflows',
            th: 'สายงานเชื่อมต่อ'
          });
        }
        const groups = [...showcase.querySelectorAll('.stack-group')];
        groups.forEach((group, idx) => {
          const idxText = group.querySelector('.stack-group-index')?.textContent.trim() || String(idx + 1).padStart(2, '0');
          const [enFull, thFull] = extractBilingualText(group.querySelector('.stack-group-title'));
          const enShort = enFull.split(/\s*&\s*|\//)[0].trim();
          const thShort = thFull.split(/(?:\s*และ\s*|,\s*|\/)/)[0].trim();
          items.push({
            section: group,
            num: idxText,
            en: enShort || enFull,
            th: thShort || thFull
          });
        });

        if (items.length > 1) {
          const bar = document.createElement('nav');
          bar.className = 'cosmic-section-spy';
          bar.setAttribute('aria-label', 'Tech stack sections / หมวดเครื่องมือ');
          const entries = items.map(item => {
            const pill = makeSpyPill(item.num, item.en, item.th, item.section);
            bar.append(pill);
            return { section: item.section, pill };
          });
          const intro = showcase.querySelector('.stack-intro');
          if (intro) intro.after(bar);
          else showcase.prepend(bar);
          spyRegistries.push({ container: stackPage, bar, entries });
        }
      }
    }
  }

  function updateScrollSpies() {
    const vh = window.innerHeight || 850;
    const readLine = Math.min(210, vh * 0.28);
    const nearBottom = window.scrollY + vh >= document.documentElement.scrollHeight - 28;

    for (const reg of spyRegistries) {
      if (reg.container.hidden) continue;
      const visible = reg.entries.filter(entry => !entry.section.hidden);
      reg.bar.hidden = visible.length < 2;
      if (reg.bar.hidden) continue;

      let active = visible[0];
      if (nearBottom) {
        active = visible[visible.length - 1];
      } else {
        for (const entry of visible) {
          if (entry.section.getBoundingClientRect().top <= readLine) {
            active = entry;
          }
        }
      }

      for (const entry of reg.entries) {
        const isCurrent = entry === active;
        if (isCurrent) {
          if (entry.pill.getAttribute('aria-current') !== 'true') {
            entry.pill.setAttribute('aria-current', 'true');
            const targetLeft = entry.pill.offsetLeft - (reg.bar.clientWidth - entry.pill.offsetWidth) / 2;
            reg.bar.scrollTo({
              left: Math.max(0, targetLeft),
              behavior: reducedMotionQuery.matches ? 'auto' : 'smooth'
            });
          }
        } else if (entry.pill.hasAttribute('aria-current')) {
          entry.pill.removeAttribute('aria-current');
        }
      }
    }
  }

  initScrollSpies();

  // Unified rAF-throttled scroll loop: header glass, laser progress bar, hero parallax, spy highlight, reveal safety.
  function syncScrollFrame() {
    scrollRaf = 0;
    const y = window.scrollY;
    if (Math.abs(y - lastScrollY) >= 2) {
      document.documentElement.dataset.scrollDir = y < lastScrollY ? 'up' : 'down';
      lastScrollY = y;
    }

    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, y / maxScroll));

    if (siteHead) {
      siteHead.classList.toggle('is-scrolled', y > 12);
      siteHead.style.setProperty('--scroll-progress', progress.toFixed(4));
      siteHead.style.setProperty('--scroll-active', y > 4 ? '1' : '0');
    }
    document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));

    if (motionEnabled && cover && !cover.hidden) {
      const clampedY = Math.max(0, y);
      const parallax = Math.min(clampedY * 0.08, 28);
      const bgY = Math.min(clampedY * 0.14, 48);
      cover.style.setProperty('--hero-parallax', parallax.toFixed(2) + 'px');
      cover.style.setProperty('--hero-bg-y', bgY.toFixed(2) + 'px');
    }

    updateScrollSpies();
    evaluateBidirectionalReveals(true, false);
  }

  function scheduleScrollSync() {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(syncScrollFrame);
    if (motionEnabled) {
      clearTimeout(scrollStopTimer);
      scrollStopTimer = setTimeout(() => evaluateBidirectionalReveals(false, false), 220);
    }
  }

  window.addEventListener('scroll', scheduleScrollSync, { passive: true });
  window.addEventListener('resize', scheduleScrollSync, { passive: true });
  document.addEventListener('toggle', () => {
    if (motionEnabled) syncReveals(false);
    scheduleScrollSync();
  }, true);

  // GPU pointer-tracked radial spotlight across cards (delegated, rAF-throttled).
  let spotRaf = 0;
  let spotTarget = null;
  let spotClientX = 0;
  let spotClientY = 0;

  document.addEventListener('pointermove', event => {
    if (!fineMotionQuery.matches) return;
    const card = event.target?.closest?.(SPOTLIGHT_SELECTOR);
    if (!card) return;
    spotTarget = card;
    spotClientX = event.clientX;
    spotClientY = event.clientY;
    if (!spotRaf) {
      spotRaf = requestAnimationFrame(() => {
        spotRaf = 0;
        if (!spotTarget) return;
        const rect = spotTarget.getBoundingClientRect();
        spotTarget.style.setProperty('--spot-x', (spotClientX - rect.left).toFixed(1) + 'px');
        spotTarget.style.setProperty('--spot-y', (spotClientY - rect.top).toFixed(1) + 'px');
      });
    }
  }, { passive: true });

  // Smooth route entrance helper (cleans up class post-animation so position: sticky is never affected).
  const pageEnterTimers = new WeakMap();
  const pageEnterListeners = new WeakMap();
  function clearPageEnterState(pageEl) {
    clearTimeout(pageEnterTimers.get(pageEl));
    pageEnterTimers.delete(pageEl);
    const listener = pageEnterListeners.get(pageEl);
    if (listener) {
      pageEl.removeEventListener('animationend', listener);
      pageEnterListeners.delete(pageEl);
    }
    pageEl.classList.remove('page-entering');
  }
  function playPageEnter(pageEl) {
    if (!motionEnabled || !pageEl || pageEl.hidden) return;
    clearPageEnterState(pageEl);
    void pageEl.offsetWidth;
    pageEl.classList.add('page-entering');
    const onEnd = event => {
      if (event.target !== pageEl || event.pseudoElement) return;
      clearPageEnterState(pageEl);
    };
    pageEnterListeners.set(pageEl, onEnd);
    pageEl.addEventListener('animationend', onEnd);
    pageEnterTimers.set(pageEl, setTimeout(() => clearPageEnterState(pageEl), 580));
  }

  // Existing bookmarks from the former tour continue to open the relevant work.
  const aliases = {
    'case-tiger-mala': 'case-tiger',
    'case-workspace-modules': 'case-workspace',
    'case-ghbank': 'case-arena',
    'case-ghbank-modules': 'case-arena-modules',
    'explore': 'directory',
    'selected-work': 'directory',
    'threshold': 'directory',
    'studio-entrance': 'directory',
    'studio-lobby': 'directory',
    'studio-systems': 'systems',
    'studio-projects': 'projects',
    'studio-tigermala': 'tigermala',
    'studio-engineering': 'engineering',
    'studio-stack': 'stack',
    'studio-journey': 'journey'
  };

  // Supports both 5-tier production-first filters and all legacy collection/origin hashes.
  const FILTER_KEYS = new Set([
    'directory',
    'work',
    'projects',
    'university',
    'systems',
    'tigermala',
    'enterprise',
    'commercial',
    'ai-games',
    'creative-tools'
  ]);

  function matchesFilter(project, id) {
    if (id === 'directory') return true;
    const group = project.dataset.group || '';
    const origin = project.dataset.origin || '';
    const sectionOrigin = project.closest('.catalog-group')?.dataset.origin || '';
    const tokens = new Set([group, origin, sectionOrigin].filter(Boolean));
    if (id === 'work') {
      return tokens.has('work') || tokens.has('enterprise') || tokens.has('commercial') || tokens.has('systems') || tokens.has('tigermala');
    }
    if (id === 'projects') {
      return tokens.has('projects') || tokens.has('ai-games') || tokens.has('creative-tools');
    }
    return tokens.has(id);
  }

  let hasRouted = false;
  let lastPageId = '';

  function route(focus = false) {
    const hash = location.hash.slice(1);
    const section = document.getElementById(aliases[hash] || hash);
    const subpage = section?.matches('.system-map,[data-case-section]') ? section : null;
    const id = subpage?.closest('article')?.id || aliases[hash] || hash;
    const filter = filters.find(a => a.hash.slice(1) === id);
    const isFilter = !!filter || FILTER_KEYS.has(id);
    const target = pages.find(el => el.id === id);
    const home = !isFilter && (!target || target === cover);
    const current = home ? cover : isFilter ? directory : target;

    for (const page of pages) page.hidden = page !== current && !(home && page === directory);
    if (motionEnabled) {
      for (const el of document.querySelectorAll('.reveal-ready.is-entering')) {
        if (el.hidden || el.closest('[hidden]')) clearEnteringState(el);
      }
    }
    for (const project of projects) {
      project.hidden = isFilter && id !== 'directory' && !matchesFilter(project, id);
    }
    for (const collection of collections) {
      collection.hidden = !collection.querySelector('.project-item:not([hidden])');
    }
    for (const a of filters) {
      if (a === filter || (home && a.hash === '#directory') || (a.hash === '#work' && filter?.closest('.work-filters'))) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    }
    const totalEl = document.querySelector('.project-total');
    if (totalEl) totalEl.textContent = projects.filter(p => !p.hidden).length;

    const video = document.querySelector('.film-player video');
    if (video && !current.contains(video)) video.pause();

    for (const item of document.querySelectorAll('.site-head nav a')) {
      const active = item.hash === '#' + current.id || (item.hash === '#directory' && (isFilter || current.matches('.case-page')));
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    if (viewer.open) viewer.close();
    document.title = (current === cover || current === directory) ? originalTitle : localized(current.querySelector('h1')) + ' — Maythas Bodkennari';
    for (const media of current.querySelectorAll('.case-media')) enhanceGallery(media);

    if (subpage) {
      subpage.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      lastScrollY = 0;
      if (motionEnabled) document.documentElement.dataset.scrollDir = 'down';
    }

    const routeSignature = current.id + (isFilter ? ':' + id : '');
    if (hasRouted && routeSignature !== lastPageId && !subpage) {
      playPageEnter(current);
      if (home && directory) playPageEnter(directory);
    }
    lastPageId = routeSignature;

    syncScrollFrame();

    // Immediately reveal visible/in-viewport cards so route or filter switches never leave content hidden.
    syncReveals(hasRouted);
    hasRouted = true;

    if (focus) {
      const h = (subpage || current).querySelector('h1,h2,h3');
      if (h) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    }
  }

  function enhanceGallery(media) {
    if (media.dataset.ready) return;
    media.dataset.ready = 'true';
    const cards = [...media.querySelectorAll('.shot-frame')];
    if (!cards.length) return;
    const selector = document.createElement('div');
    selector.className = 'gallery-selector';
    selector.setAttribute('role', 'group');
    selector.setAttribute('aria-label', 'Screenshots / เลือกภาพ');
    const buttons = cards.map((card, n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', (n + 1) + ' · ' + card.querySelector('img').alt);
      const thumbnail = card.querySelector('img').cloneNode(false);
      thumbnail.alt = '';
      b.append(thumbnail);
      b.onclick = () => select(n);
      selector.append(b);
      return b;
    });
    const chapters = [...media.querySelectorAll('[data-gallery-index]')];
    chapters.forEach(button => {
      button.onclick = () => {
        const index = Number(button.dataset.galleryIndex);
        select(index);
        selector.scrollLeft = buttons[index].offsetLeft - buttons[0].offsetLeft;
      };
    });
    function select(n) {
      const current = chapters.filter(button => Number(button.dataset.galleryIndex) <= n).at(-1);
      chapters.forEach(button => button.setAttribute('aria-pressed', String(button === current)));
      cards.forEach((c, i) => { c.hidden = i !== n; });
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    }
    if (cards.length > 1) media.append(selector);
    select(0);
  }

  const slides = [...document.querySelectorAll('.feature-slide')];
  const slideButtons = [...document.querySelectorAll('[data-slide]')];
  const feature = cover.querySelector('.feature');
  const featureNotes = [...feature.querySelectorAll('[data-feature-note]')];
  let activeSlide = 0;

  function selectSlide(index) {
    activeSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, n) => {
      const offset = (n - activeSlide + slides.length) % slides.length;
      let depth;
      if (offset === 0) depth = 'front';
      else if (offset === 1) depth = 'right';
      else if (offset === slides.length - 1) depth = 'left';
      slide.hidden = !depth;
      if (depth) slide.dataset.depth = depth;
      else delete slide.dataset.depth;
      slide.tabIndex = offset === 0 ? 0 : -1;
      slide.setAttribute('aria-hidden', String(offset !== 0));
    });
    slideButtons.forEach((button, n) => button.setAttribute('aria-pressed', String(n === activeSlide)));
    featureNotes.forEach((note, n) => { note.hidden = n !== activeSlide; });
  }

  slideButtons.forEach((button, n) => {
    button.onclick = () => selectSlide(n);
    button.addEventListener('keydown', event => {
      const targets = { ArrowLeft: n - 1, ArrowRight: n + 1, Home: 0, End: slides.length - 1 };
      if (!(event.key in targets)) return;
      event.preventDefault();
      selectSlide(targets[event.key]);
      slideButtons[activeSlide].focus();
    });
  });
  selectSlide(0);

  cover.addEventListener('pointermove', event => {
    if (!fineMotionQuery.matches) return;
    const box = cover.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    cover.style.setProperty('--pan-x', x * -12 + 'px');
    cover.style.setProperty('--pan-y', y * -8 + 'px');
    cover.style.setProperty('--yaw', x * 8 + 'deg');
    cover.style.setProperty('--pitch', y * -6 + 'deg');
  });
  cover.addEventListener('pointerleave', () => {
    for (const key of ['--pan-x', '--pan-y', '--yaw', '--pitch']) cover.style.removeProperty(key);
  });

  let touchOrigin;
  feature.addEventListener('touchstart', e => { touchOrigin = e.touches[0]; }, { passive: true });
  feature.addEventListener('touchend', e => {
    if (!touchOrigin) return;
    const point = e.changedTouches[0];
    const dx = point.clientX - touchOrigin.clientX;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(point.clientY - touchOrigin.clientY)) {
      if (e.cancelable) e.preventDefault();
      selectSlide(activeSlide + (dx < 0 ? 1 : -1));
    }
    touchOrigin = null;
  }, { passive: false });

  for (const player of document.querySelectorAll('.film-player')) {
    const video = player.querySelector('video');
    const clips = [...player.querySelectorAll('[data-poster]')];
    clips[0]?.setAttribute('aria-current', 'true');
    for (const clip of clips) clip.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      video.pause();
      video.poster = clip.dataset.poster;
      video.querySelector('[type="video/webm"]').src = clip.dataset.webm;
      video.querySelector('[type="video/mp4"]').src = clip.href;
      video.load();
      video.setAttribute('aria-label', clip.textContent);
      for (const choice of clips) choice.removeAttribute('aria-current');
      clip.setAttribute('aria-current', 'true');
      video.focus();
    });
  }

  function label(card) {
    if (card.dataset.captionEn) return document.documentElement.lang === 'th' ? card.dataset.captionTh : card.dataset.captionEn;
    if (card.matches('.shot-frame, .ops-shot-card, .guide-quad-card')) return localized(card);
    const figcap = card.closest('figure')?.querySelector('figcaption');
    return card.dataset.title || (figcap ? localized(figcap) : '') || card.querySelector('img')?.alt || '';
  }

  function showImage(index) {
    position = (index + images.length) % images.length;
    const card = images[position];
    viewer.querySelector('[data-image-error]').hidden = true;
    image.alt = card.querySelector('img')?.alt || label(card);
    image.src = card.dataset.cert;
    caption.textContent = label(card);
    viewer.querySelector('[data-original]').href = image.src;
    viewer.querySelector('.viewer-position').textContent = (position + 1) + ' / ' + images.length;
    const thumbs = [...strip.children];
    thumbs.forEach((item, n) => item.setAttribute('aria-pressed', String(n === position)));
    if (viewer.open) thumbs[position]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function openGallery(card) {
    opener = card;
    const boundary = card.closest('[data-evidence-group],[data-entry]');
    const group = boundary || card.closest('section');
    const seen = new Set();
    images = [...group.querySelectorAll('[data-cert]')].filter(el => {
      if (el.closest('[data-evidence-group],[data-entry]') !== boundary) return false;
      if (seen.has(el.dataset.cert)) return false;
      seen.add(el.dataset.cert);
      return true;
    });
    strip.replaceChildren();
    for (const [n, item] of images.entries()) {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.setAttribute('aria-label', (n + 1) + ' · ' + label(item));
      const preview = document.createElement('img');
      preview.alt = '';
      preview.src = item.dataset.cert;
      thumb.append(preview);
      thumb.addEventListener('click', () => showImage(n));
      strip.append(thumb);
    }
    const single = images.length < 2;
    for (const control of viewer.querySelectorAll('[data-previous],[data-next],.viewer-strip')) control.hidden = single;
    viewer.showModal();
    document.body.classList.add('viewing-evidence');
    showImage(images.findIndex(item => item.dataset.cert === card.dataset.cert));
  }

  document.addEventListener('click', event => {
    const card = event.target.closest('[data-cert]');
    if (card && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      openGallery(card);
    }
  });

  document.addEventListener('keydown', e => {
    if (['Enter', ' '].includes(e.key) && e.target.matches('div[data-cert][role="button"]')) {
      e.preventDefault();
      openGallery(e.target);
    }
  });

  viewer.querySelector('[data-close]').onclick = () => viewer.close();
  viewer.querySelector('[data-previous]').onclick = () => showImage(position - 1);
  viewer.querySelector('[data-next]').onclick = () => showImage(position + 1);
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      showImage(position + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });

  let startX;
  image.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  image.addEventListener('touchend', e => {
    const delta = e.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 55) showImage(position + (delta < 0 ? 1 : -1));
  }, { passive: true });
  image.addEventListener('error', () => { viewer.querySelector('[data-image-error]').hidden = false; });
  viewer.addEventListener('close', () => {
    document.body.classList.remove('viewing-evidence');
    if (opener?.getClientRects().length) opener.focus({ preventScroll: true });
  });

  window.addEventListener('hashchange', () => route(true));
  window.addEventListener('load', () => {
    const h = location.hash;
    if (h === '#cover' || h === '#top') {
      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => evaluateBidirectionalReveals(false, false));
    }
  }, { once: true });
  route();
})();
