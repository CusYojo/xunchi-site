(() => {
  const rail = document.getElementById('hero-products');
  if (!rail || rail.children.length < 2) return;
  const controls = rail.nextElementSibling;
  const previous = controls.querySelector('[data-hero-prev]');
  const next = controls.querySelector('[data-hero-next]');
  const marker = controls.querySelector('.shelf-track div');

  function update() {
    const limit = rail.scrollWidth - rail.clientWidth;
    const position = Math.max(0, Math.min(rail.scrollLeft, limit));
    controls.hidden = limit < 1;
    previous.disabled = position <= 1;
    next.disabled = position >= limit - 1;
    marker.style.width = (100 * rail.clientWidth / rail.scrollWidth) + '%';
    marker.style.transform = 'translateX(' + (100 * position / rail.clientWidth) + '%)';
  }

  function move(direction) {
    const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({ left: direction * step, behavior: reduced ? 'instant' : 'smooth' });
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  rail.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
