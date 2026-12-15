(() => {
  const makeImageUrl = (prefix, number) => `${prefix}${number}.jpg`;

  function createSlide(slider, prefix, number, altText) {
    const slide = document.createElement('div');
    slide.className = 'carousel-slide';
    slide.dataset.number = String(number);
    const image = document.createElement('img');
    image.alt = `${altText} ${number}`;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.dataset.src = makeImageUrl(prefix, number);
    image.addEventListener('error', () => {
      slide.classList.add('is-missing');
      slide.querySelector('.missing-placeholder').textContent = `IMAGE · ${prefix}${number}.jpg`;
    }, { once: true });
    const placeholder = document.createElement('div');
    placeholder.className = 'missing-placeholder';
    placeholder.textContent = `IMAGE · ${prefix}${number}.jpg`;
    slide.append(image, placeholder);
    slider.append(slide);
    return slide;
  }

  function initSlider(slider) {
    const prefix = slider.dataset.path;
    const start = Number(slider.dataset.start || 1);
    const end = Number(slider.dataset.end || start);
    const alt = slider.dataset.alt || 'Portfolio photograph';
    const slides = [];
    for (let number = start; number <= end; number += 1) {
      slides.push(createSlide(slider, prefix, number, alt));
    }

    let current = 0;
    let timer = null;
    let resumeTimer = null;
    let pointerDown = false;
    let programmaticScroll = false;
    const count = slider.closest('.carousel-wrap')?.querySelector('[data-carousel-count]');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const loadImage = (index, eager = false) => {
      if (index < 0 || index >= slides.length) return;
      const image = slides[index].querySelector('img');
      if (!image || image.src || !image.dataset.src) return;
      image.src = image.dataset.src;
      image.loading = eager ? 'eager' : 'lazy';
      if (eager) image.fetchPriority = 'high';
    };

    const warmAround = (index) => {
      [-1, 0, 1, 2].forEach((offset) => {
        const target = index + offset;
        if (target >= 0 && target < slides.length) loadImage(target, offset === 0 || offset === 1);
      });
    };

    const updateCount = () => {
      if (!slides.length) return;
      let currentSlide = 0;
      let smallestDistance = Number.POSITIVE_INFINITY;
      slides.forEach((slide, index) => {
        const distance = Math.abs(slide.offsetLeft - slider.scrollLeft);
        if (distance < smallestDistance) {
          smallestDistance = distance;
          currentSlide = index;
        }
      });
      if (count) count.textContent = `${String(currentSlide + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
      current = currentSlide;
      warmAround(currentSlide);
    };

    const goTo = (index) => {
      if (!slides.length) return;
      const target = (index + slides.length) % slides.length;
      warmAround(target);
      programmaticScroll = true;
      slider.scrollTo({ left: slides[target].offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
      current = target;
      if (count) count.textContent = `${String(target + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
      window.setTimeout(() => { programmaticScroll = false; }, reduceMotion ? 50 : 650);
    };

    const stopAutoplay = () => {
      window.clearInterval(timer);
      window.clearTimeout(resumeTimer);
      timer = null;
      resumeTimer = null;
    };
    const startAutoplay = () => {
      stopAutoplay();
      if (reduceMotion || document.hidden) return;
      timer = window.setInterval(() => goTo(current + 1), 2000);
    };
    const pauseForUser = () => {
      stopAutoplay();
      window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(startAutoplay, 2600);
    };

    slider.addEventListener('pointerdown', () => { pointerDown = true; pauseForUser(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((eventName) => slider.addEventListener(eventName, () => {
      if (pointerDown) { pointerDown = false; pauseForUser(); }
    }));
    slider.addEventListener('wheel', pauseForUser, { passive: true });
    slider.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') { event.preventDefault(); goTo(current + 1); pauseForUser(); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(current - 1); pauseForUser(); }
    });
    slider.addEventListener('scroll', () => {
      if (!programmaticScroll) updateCount();
    }, { passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? stopAutoplay() : startAutoplay());

    warmAround(0);
    updateCount();
    startAutoplay();
  }

  function parseSeries(value) {
    return value.split(',').map((part) => {
      const [prefix, range] = part.trim().split(':');
      const [first, last] = range.split('-').map(Number);
      const entries = [];
      for (let number = first; number <= last; number += 1) entries.push({ prefix, number });
      return entries;
    }).flat();
  }

  function initGrid(grid) {
    const entries = parseSeries(grid.dataset.series || '');
    const batchSize = Math.max(1, Number(grid.dataset.batch || 12));
    const altText = grid.dataset.alt || 'Portfolio photograph';
    const button = grid.parentElement.querySelector('[data-load-more]');
    const progress = grid.parentElement.querySelector('[data-grid-progress]');
    let cursor = 0;

    const appendBatch = () => {
      const end = Math.min(cursor + batchSize, entries.length);
      const fragment = document.createDocumentFragment();
      for (; cursor < end; cursor += 1) {
        const { prefix, number } = entries[cursor];
        const file = makeImageUrl(prefix, number);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'gallery-card';
        card.dataset.full = file;
        card.dataset.file = `${prefix}${number}.jpg`;
        card.setAttribute('aria-label', `Open ${altText.toLowerCase()} ${number}`);
        const image = document.createElement('img');
        image.src = file;
        image.alt = `${altText} ${number}`;
        image.loading = cursor < 6 ? 'eager' : 'lazy';
        image.decoding = 'async';
        if (cursor < 6) image.fetchPriority = 'high';
        image.addEventListener('error', () => card.classList.add('is-missing'), { once: true });
        card.append(image);
        fragment.append(card);
      }
      grid.append(fragment);
      if (progress) progress.textContent = `${cursor} / ${entries.length} PHOTOS LOADED INTO THE PAGE`;
      if (button) button.hidden = cursor >= entries.length;
      if (cursor >= entries.length && progress) progress.textContent = `COMPLETE COLLECTION · ${entries.length} PHOTOS`;
    };

    if (button) button.addEventListener('click', appendBatch);
    appendBatch();

    // Load the next batch as the visitor approaches the end of the current one.
    if ('IntersectionObserver' in window) {
      const sentinel = document.createElement('div');
      sentinel.className = 'grid-sentinel';
      sentinel.setAttribute('aria-hidden', 'true');
      sentinel.style.height = '1px';
      grid.after(sentinel);
      const observer = new IntersectionObserver((records) => {
        if (records.some((record) => record.isIntersecting) && cursor < entries.length) appendBatch();
      }, { rootMargin: '700px 0px' });
      observer.observe(sentinel);
    }
  }

  function initLightbox() {
    const lightbox = document.querySelector('[data-lightbox]');
    if (!lightbox) return;
    const image = lightbox.querySelector('figure img');
    const caption = lightbox.querySelector('figcaption');
    const closeButton = lightbox.querySelector('.lightbox-close');
    const previousButton = lightbox.querySelector('.lightbox-prev');
    const nextButton = lightbox.querySelector('.lightbox-next');
    let cards = [];
    let activeIndex = 0;
    let lastFocused = null;

    const refreshCards = () => { cards = Array.from(document.querySelectorAll('.gallery-card:not(.is-missing)')); };
    const show = (index) => {
      if (!cards.length) return;
      activeIndex = (index + cards.length) % cards.length;
      const card = cards[activeIndex];
      image.src = card.dataset.full;
      image.alt = card.querySelector('img')?.alt || 'ArtSingle Productions photograph';
      caption.textContent = card.dataset.file || '';
    };
    const open = (card) => {
      refreshCards();
      lastFocused = document.activeElement;
      show(cards.indexOf(card));
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      closeButton.focus();
    };
    const close = () => {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      image.src = '';
      document.body.style.overflow = '';
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    };

    document.addEventListener('click', (event) => {
      const card = event.target.closest('.gallery-card');
      if (card && !card.classList.contains('is-missing')) open(card);
    });
    closeButton.addEventListener('click', close);
    previousButton.addEventListener('click', () => show(activeIndex - 1));
    nextButton.addEventListener('click', () => show(activeIndex + 1));
    lightbox.addEventListener('click', (event) => { if (event.target === lightbox) close(); });
    document.addEventListener('keydown', (event) => {
      if (!lightbox.classList.contains('is-open')) return;
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') show(activeIndex - 1);
      if (event.key === 'ArrowRight') show(activeIndex + 1);
    });
  }

  document.querySelectorAll('[data-slider]').forEach(initSlider);
  document.querySelectorAll('[data-grid]').forEach(initGrid);
  initLightbox();
})();
