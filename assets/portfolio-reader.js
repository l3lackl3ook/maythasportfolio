(() => {
  const sections = [...document.querySelectorAll('main > section')];
  const collections = sections.filter(section => section.querySelector('.case-list'));
  const entries = new Map([...document.querySelectorAll('[data-entry]')].map(el => [el.id, el]));
  const viewer = document.getElementById('evidenceViewer');
  const caption = document.getElementById('evidenceCaption');
  const image = document.getElementById('evidenceImage');
  const strip = viewer.querySelector('.viewer-strip');
  const localized = el => (el.querySelector(document.documentElement.lang === 'th' ? '.th' : '.en') || el).textContent.trim();
  const originalTitle = document.title;
  let view = null;
  let images = [];
  let position = 0;
  let opener;

  function linkCopy(link, className) {
    const copy = document.createElement('a');
    copy.href = link.hash;
    copy.className = className;
    copy.append(link.querySelector('strong')?.cloneNode(true) || link.cloneNode(true).firstChild);
    return copy;
  }

  // Keep the article HTML in place so native anchors and search engines can read it.
  for (const section of collections) {
    const index = section.querySelector('.case-list');
    const links = [...index.querySelectorAll('a')];
    const heading = section.querySelector('.folio-heading h2');
    for (const [i, link] of links.entries()) {
      const entry = entries.get(link.hash.slice(1));
      const trail = document.createElement('nav');
      trail.className = 'reader-trail';
      trail.setAttribute('aria-label', 'Portfolio navigation');
      const home = section.querySelector('.folio-heading > a').cloneNode(true);
      const back = document.createElement('a');
      back.href = '#' + section.id;
      back.append(...[...heading.childNodes].map(n => n.cloneNode(true)));
      trail.append(home, document.createTextNode(' / '), back);
      entry.before(trail);
      const more = document.createElement('nav');
      more.className = 'reader-more';
      more.setAttribute('aria-label', 'Related entries');
      if (i > 0) more.append(linkCopy(links[i - 1], 'reader-prev'));
      if (i + 1 < links.length) more.append(linkCopy(links[i + 1], 'reader-next'));
      entry.after(more);
      entry.tabIndex = -1;
    }
  }

  function route(focus = false) {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const article = entries.get(id) || target?.closest('[data-entry]');
    const studio = id === 'threshold' || /^studio-(entrance|lobby|systems|engineering|projects|tigermala|stack|journey)$/.test(id);
    const section = studio ? document.getElementById('explore') : target?.closest('main > section');
    const home = !section || ['cover','selected-work','directory'].includes(section.id);
    if (viewer.open) viewer.close();
    for (const item of sections) {
      item.hidden = home ? !['cover','selected-work','directory'].includes(item.id) : section !== item;
    }
    for (const group of collections) {
      group.classList.toggle('reading', !!article && group.contains(article));
    }
    for (const el of entries.values()) el.classList.toggle('current-entry', el === article);
    const activeLink = article && section.querySelector('.case-list a[href="#' + article.id + '"] strong');
    const activeTitle = activeLink || section?.querySelector('.folio-heading h2');
    document.title = activeTitle ? localized(activeTitle) + ' — Maythas Bodkennari' : originalTitle;
    const currentMenu = home ? '#directory' : collections.includes(section) ? '#directory' : '#' + section.id;
    for (const item of document.querySelectorAll('#navLinks a')) {
      if (item.hash === currentMenu) item.setAttribute('aria-current','location');
      else item.removeAttribute('aria-current');
    }
    // Native fragment scrolling can occur while the previous route still hides the target.
    const dest = article?.previousElementSibling || (home && section ? section : null);
    if (id && dest) dest.scrollIntoView({behavior:'instant',block:'start'});
    else window.scrollTo({top:0,behavior:'instant'});
    view = {article, section, activeTitle};
    if (focus) {
      const landing = article || section?.querySelector('h1,h2') || document.getElementById('cover-title');
      landing.tabIndex = -1;
      landing.focus({preventScroll:true});
    }
  }

  function label(card) {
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
    thumbs.forEach((item,n) => item.setAttribute('aria-pressed', String(n === position)));
    if (viewer.open) thumbs[position]?.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  function openGallery(card) {
    opener = card;
    const group = card.closest('[data-entry]') || card.closest('section');
    const seen = new Set();
    images = [...group.querySelectorAll('[data-cert]')].filter(el => {
      if (seen.has(el.dataset.cert)) return false;
      seen.add(el.dataset.cert);
      return true;
    });
    strip.replaceChildren();
    for (const [n, item] of images.entries()) {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.setAttribute('aria-label', (n+1) + ' · ' + label(item));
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
    if (['Enter',' '].includes(e.key) && e.target.matches('div[data-cert][role="button"]')) {
      e.preventDefault(); openGallery(e.target);
    }
  });
  viewer.querySelector('[data-close]').onclick = () => viewer.close();
  viewer.querySelector('[data-previous]').onclick = () => showImage(position - 1);
  viewer.querySelector('[data-next]').onclick = () => showImage(position + 1);
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault(); showImage(position + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let startX;
  image.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, {passive:true});
  image.addEventListener('touchend', e => {
    const delta = e.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 55) showImage(position + (delta < 0 ? 1 : -1));
  }, {passive:true});
  image.addEventListener('error', () => { viewer.querySelector('[data-image-error]').hidden = false; });
  viewer.addEventListener('close', () => {
    document.body.classList.remove('viewing-evidence');
    if (opener?.getClientRects().length) opener.focus({preventScroll:true});
  });
  window.addEventListener('hashchange', () => route(true));
  new MutationObserver(() => {
    if (view?.activeTitle) document.title = localized(view.activeTitle) + ' — Maythas Bodkennari';
  }).observe(document.documentElement, {attributeFilter:['lang']});
  document.body.classList.add('reader-ready');
  route();
})();
