/* A Book Now link is still a normal link when JavaScript or GSAP is unavailable. */
(function () {
  'use strict';
  if (!window.gsap) return;
  var navigating = false;
  var overlay;
  var timeline;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function reset() {
    if (timeline) timeline.kill();
    timeline = null;
    if (overlay) overlay.remove();
    overlay = null;
    gsap.set(document.body, { clearProps: 'opacity,transform' });
    document.documentElement.style.removeProperty('background-color');
    document.querySelectorAll('[data-book-transition]').forEach(function (link) {
      link.classList.remove('book-transition-pressed');
    });
    navigating = false;
  }
  window.addEventListener('pageshow', function (event) { if (event.persisted) reset(); });

  document.querySelectorAll('[data-book-transition]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      if (navigating) { event.preventDefault(); return; }
      event.preventDefault();
      navigating = true;
      document.documentElement.style.backgroundColor = 'var(--ink)';
      var destination = link.href;
      link.classList.add('book-transition-pressed');

      var prefetch = document.createElement('link');
      prefetch.rel = 'prefetch';
      prefetch.href = destination;
      prefetch.as = 'document';
      document.head.appendChild(prefetch);

      if (!reduced) {
        overlay = document.createElement('div');
        overlay.className = 'book-transition-mark';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.textContent = '’';
        document.documentElement.appendChild(overlay);
      }
      timeline = gsap.timeline({ onComplete: function () { window.location.assign(destination); } });
      timeline.to(document.body, {
        opacity: 0, y: reduced ? 0 : -20,
        duration: reduced ? 0.15 : 0.2, ease: 'power3.out'
      }, 0.08);
      if (overlay) {
        timeline.fromTo(overlay, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.10, ease: 'power3.out' }, 0.08)
          .to(overlay, { opacity: 0, duration: 0.10, ease: 'power2.in' }, 0.18);
      }
    });
  });
}());
