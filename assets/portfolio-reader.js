(() => {
  const pages = [...document.querySelectorAll('main > section,main > article')];
  const cover = document.getElementById('cover');
  const directory = document.getElementById('directory');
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

  // Sticky frosted header shadow on scroll.
  function syncHeader() {
    if (siteHead) siteHead.classList.toggle('is-scrolled', window.scrollY > 12);
  }
  window.addEventListener('scroll', syncHeader, { passive: true });
  syncHeader();

  // Progressive scroll-reveal: only activates when reduced motion is NOT requested.
  const REVEAL_SELECTOR = '.project-item, .stack-pipe-card, .stack-group, .case-hero, .system-map, .architecture';
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let revealObserver = null;
  let motionEnabled = false;

  function initMotion() {
    if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) return;
    motionEnabled = true;
    document.documentElement.classList.add('js-motion');
    revealObserver = new IntersectionObserver(entries => {
      let batch = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        el.style.setProperty('--reveal-delay', Math.min(batch++, 6) * 45 + 'ms');
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
      }
    }, { threshold: 0.06, rootMargin: '0px 0px -20px 0px' });
  }

  function syncReveals(isRouteChange = false) {
    if (!motionEnabled || !revealObserver) return;
    const targets = document.querySelectorAll(REVEAL_SELECTOR);
    const viewportCutoff = window.innerHeight * 0.98;
    let visibleIdx = 0;
    for (const el of targets) {
      if (el.hidden || el.closest('[hidden]')) continue;
      if (el.classList.contains('is-visible')) continue;
      el.classList.add('reveal-ready');
      const rect = el.getBoundingClientRect();
      if (rect.top < viewportCutoff && rect.bottom > -20) {
        el.style.setProperty('--reveal-delay', isRouteChange ? '0ms' : Math.min(visibleIdx++, 6) * 45 + 'ms');
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
      } else {
        revealObserver.observe(el);
      }
    }
  }

  initMotion();
  reducedMotionQuery.addEventListener?.('change', event => {
    if (event.matches) {
      motionEnabled = false;
      document.documentElement.classList.remove('js-motion');
      revealObserver?.disconnect();
      for (const el of document.querySelectorAll('.reveal-ready')) {
        el.classList.add('is-visible');
      }
    }
  });

  // Existing bookmarks from the former tour continue to open the relevant work.
  const aliases = {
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

    if (subpage) subpage.scrollIntoView({ block: 'start', behavior: 'instant' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
    syncHeader();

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

  const motion = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  cover.addEventListener('pointermove', event => {
    if (!motion.matches) return;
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
    if (card.matches('.shot-frame')) return localized(card);
    return card.dataset.title || card.closest('figure')?.querySelector('figcaption')?.textContent || card.querySelector('img')?.alt || '';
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
  route();
})();
