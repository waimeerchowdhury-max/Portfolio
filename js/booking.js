(function () {
  'use strict';
  function enterBooking() {
    var root = document.documentElement;
    if (!root.classList.contains('booking-enter')) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.classList.remove('booking-enter');
    if (window.gsap) {
      gsap.fromTo(document.body,
        { opacity: 0, y: reduced ? 0 : 20 },
        { opacity: 1, y: 0, duration: reduced ? 0.15 : 0.2, ease: 'power3.out', clearProps: 'opacity,transform' });
    }
  }
  if (document.readyState === 'complete') enterBooking();
  else window.addEventListener('load', enterBooking, { once: true });
  var menu = document.getElementById('menu');
  var menuButton = document.getElementById('menu-btn');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    menu.inert = !open;
    menu.setAttribute('aria-hidden', String(!open));
    menuButton.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-locked', open);
    document.documentElement.classList.toggle('is-locked', open);
  }
  menuButton.addEventListener('click', function () { setMenu(menuButton.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') { setMenu(false); menuButton.focus(); }
    if (event.key === 'Escape') document.body.classList.remove('focus-mode');
  });
  document.getElementById('focus-btn').addEventListener('click', function () { document.body.classList.add('focus-mode'); document.getElementById('focus-exit').focus(); });
  document.getElementById('focus-exit').addEventListener('click', function () { document.body.classList.remove('focus-mode'); document.getElementById('focus-btn').focus(); });
  document.getElementById('inquiry-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var form = event.currentTarget;
    var values = new FormData(form);
    var lines = [];
    values.forEach(function (value, key) { lines.push(key + ': ' + (value || 'Not provided')); });
    var mailto = 'mailto:contact@theapostrophe.media?subject=' + encodeURIComponent('Photography inquiry from ' + values.get('Name')) + '&body=' + encodeURIComponent(lines.join('\n'));
    document.getElementById('form-status').textContent = 'Your email app should open with your inquiry. Please send the email there; it has not been sent yet. If nothing opens, email contact@theapostrophe.media directly.';
    window.location.href = mailto;
  });
}());
