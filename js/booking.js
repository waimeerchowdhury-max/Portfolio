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
  var FORMSPREE_ENDPOINT = 'https://formspree.io/f/xbgyglzr';
  var inquiryForm = document.getElementById('inquiry-form');
  var formStatus = document.getElementById('form-status');
  var formSuccess = document.getElementById('form-success');
  var phoneInput = document.getElementById('phone');
  var dateInput = document.getElementById('date');

  function sanitizePhone(value) {
    var hasLeadingPlus = value.charAt(0) === '+';
    var cleaned = value.replace(/[^\d ()-]/g, '');
    return (hasLeadingPlus ? '+' : '') + cleaned;
  }

  if (phoneInput) {
    phoneInput.addEventListener('input', function () {
      var original = this.value;
      var cleaned = sanitizePhone(original);
      if (cleaned === original) return;
      var cursor = this.selectionStart;
      var cleanedBeforeCursor = sanitizePhone(original.slice(0, cursor));
      this.value = cleaned;
      if (typeof cursor === 'number') {
        this.setSelectionRange(cleanedBeforeCursor.length, cleanedBeforeCursor.length);
      }
    });
  }

  function dateInputValue(date) {
    var month = date.getMonth() + 1;
    var day = date.getDate();
    return date.getFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
  }

  function setDateRange() {
    var today = new Date();
    var todayValue = dateInputValue(today);
    var maxDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    maxDate.setFullYear(maxDate.getFullYear() + 1);
    var maxValue = dateInputValue(maxDate);
    dateInput.min = todayValue;
    dateInput.max = maxValue;
    dateInput.setAttribute('min', todayValue);
    dateInput.setAttribute('max', maxValue);
  }

  if (dateInput) {
    setDateRange();
    dateInput.addEventListener('focus', setDateRange);
  }

  inquiryForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var form = event.currentTarget;
    var button = form.querySelector('.send-button');
    var originalLabel = button.innerHTML;
    var phoneDigits = phoneInput ? phoneInput.value.replace(/[^0-9]/g, '').length : 0;
    if (phoneInput && phoneDigits !== 11) {
      formStatus.textContent = 'Please enter an 11-digit phone number.';
      phoneInput.focus();
      return;
    }
    if (dateInput && dateInput.value && (dateInput.value < dateInput.min || dateInput.value > dateInput.max)) {
      formStatus.textContent = 'Please choose a date within the next 12 months.';
      dateInput.focus();
      return;
    }
    formStatus.textContent = '';
    button.disabled = true;
    button.innerHTML = 'Sending…';
    fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      headers: { 'Accept': 'application/json' },
      body: new FormData(form)
    }).then(function (response) {
      if (!response.ok) throw new Error('Submission failed with status ' + response.status);
      return response.json().catch(function () { return {}; });
    }).then(function () {
      form.hidden = true;
      formSuccess.hidden = false;
      formSuccess.focus();
    }).catch(function () {
      button.disabled = false;
      button.innerHTML = originalLabel;
      formStatus.innerHTML = 'Something went wrong — please try again, or email <a href="mailto:contact@theapostrophe.media">contact@theapostrophe.media</a> directly.';
    });
  });
}());
