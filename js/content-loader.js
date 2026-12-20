/* Load CMS-managed content before the page-specific scripts start. The checked-in
   js/data.js manifest remains a fail-open fallback for local file previews. */
(function () {
  'use strict';

  var bookingPage = document.body.classList.contains('booking-page');
  var root = bookingPage ? '../' : '';
  var fallback = window.SITE_DATA || {};
  var knownSizes = window.IMG_SIZES || {};
  var sizeSuffixes = /-(400|640|960|1280|1600|2400)$/;

  function text(value, fallbackValue) {
    return value === undefined || value === null ? (fallbackValue || '') : String(value);
  }

  function imageRef(value) {
    var raw = typeof value === 'object' && value ? (value.image || value.src || '') : value;
    raw = text(raw);
    var filename = raw.split('?')[0].split('/').pop();
    var base = filename.replace(/\.[^.]+$/, '').replace(sizeSuffixes, '');
    if ((fallback.imageSources && fallback.imageSources[base]) || knownSizes[base]) return base;
    return raw;
  }

  function fallbackSeries(id) {
    return (fallback.series || []).filter(function (series) { return series.id === id; })[0] || {};
  }

  function fallbackAlt(series, id, index) {
    return series.title + ' featuring ' + ((series.credit && series.credit[id]) || series.person) + ' — frame ' + (index + 1);
  }

  function normalize(raw) {
    var data = Object.assign({}, fallback);
    var hero = raw.hero || {};
    var rawSeries = Array.isArray(raw.series) ? raw.series : (fallback.series || []);

    data.hero = {
      headline: text(hero.headline, 'The Apostrophe Media — New York portrait, event, studio, and street photography'),
      subhead: text(hero.subhead, 'a portfolio by Waimeer Chowdhury')
    };
    data.heroSlides = (Array.isArray(hero.slides) ? hero.slides : (fallback.heroSlides || [])).map(function (slide) {
      var image = imageRef(slide.image || slide.img);
      return {
        img: image,
        series: text(slide.series),
        pos: text(slide.position || slide.pos, '50% 50%'),
        alt: text(slide.alt, 'Portfolio image')
      };
    });

    data.series = rawSeries.map(function (series) {
      var old = fallbackSeries(series.id);
      var entries = Array.isArray(series.images)
        ? series.images
        : (series.imgs || old.imgs || []).map(function (id, index) {
            return { image: id, alt: fallbackAlt(old, id, index) };
          });
      var credits = {};
      var imgs = [];
      var alts = [];
      entries.forEach(function (entry, index) {
        var rawImage = typeof entry === 'object' ? entry : { image: entry };
        var image = imageRef(rawImage.image || rawImage.src);
        if (!image) return;
        imgs.push(image);
        alts.push(text(rawImage.alt, fallbackAlt(old, image, index)));
        if (rawImage.credit) credits[image] = String(rawImage.credit);
      });
      var oldCredits = old.credit || {};
      Object.keys(oldCredits).forEach(function (id) {
        if (!credits[id]) credits[id] = oldCredits[id];
      });
      return {
        id: text(series.id, old.id),
        title: text(series.title, old.title),
        person: text(series.person, old.person),
        pos: text(series.position || series.pos, old.pos || '50% 50%'),
        imgs: imgs,
        alts: alts,
        credit: credits
      };
    });

    data.persons = (Array.isArray(raw.persons) ? raw.persons : (fallback.persons || [])).map(function (person) {
      return {
        name: text(person.name),
        img: imageRef(person.image || person.img),
        owner: !!person.owner
      };
    });

    var about = raw.about || fallback.about || {};
    var portrait = about.portrait || {};
    data.about = {
      lead: text(about.lead),
      portrait: {
        img: imageRef(portrait.image || portrait.img),
        pos: text(portrait.position || portrait.pos, '50% 50%'),
        alt: text(portrait.alt, 'Photographer portrait')
      },
      paragraphs: Array.isArray(about.paragraphs) ? about.paragraphs.map(String) : [],
      signoff: text(about.signoff),
      stats: (Array.isArray(about.stats) ? about.stats : []).map(function (stat) {
        return { n: text(stat.value || stat.n), label: text(stat.label) };
      })
    };

    data.booking = Object.assign({
      headingLine1: 'Let’s create',
      headingLine2: 'something',
      subhead: 'Share your idea, preferred date and location. We will discuss response timing when you connect.',
      inquiryTitle: 'Tell us about your project',
      requiredNote: 'Fields marked * are required.',
      detailsPlaceholder: 'Share your ideas, location, or anything else you have in mind.',
      confirmationTitle: 'Thanks — your inquiry is in.',
      confirmationText: 'I’ll get back to you within 1-2 business days.',
      asideKicker: '’ let’s connect',
      asideTitle: 'Prefer another way?',
      asideText: 'Have a question before you book? Reach out directly.',
      asideNote: 'Based in New York. Have a destination in mind? Include it in your inquiry to discuss travel and response timing.'
    }, raw.booking || {});

    data.contact = Object.assign({}, fallback.contact || {}, raw.contact || {});
    data.footer = Object.assign({
      copyright: '© 2026 the’apostrophe',
      basedIn: data.contact.location || 'New York, NY'
    }, raw.footer || {});
    data.contact.location = text(data.footer.basedIn, data.contact.location || 'New York, NY');
    return data;
  }

  function setText(selector, value) {
    var element = document.querySelector(selector);
    if (element && value !== undefined) element.textContent = value;
  }

  function applyPageCopy(data) {
    if (!bookingPage) {
      setText('#hero-headline', data.hero && data.hero.headline);
      setText('#hero-sub', data.hero && data.hero.subhead);
    } else {
      var booking = data.booking || {};
      setText('#booking-heading-line-1', booking.headingLine1);
      setText('#booking-heading-line-2', booking.headingLine2);
      setText('#booking-subhead', booking.subhead);
      setText('#inquiry-title', booking.inquiryTitle);
      setText('#required-note', booking.requiredNote);
      var details = document.querySelector('#details');
      if (details && booking.detailsPlaceholder) details.placeholder = booking.detailsPlaceholder;
      setText('#booking-aside-kicker', booking.asideKicker);
      setText('#other-ways', booking.asideTitle);
      setText('#booking-aside-text', booking.asideText);
      setText('#booking-aside-note', booking.asideNote);
      setText('#form-success-title', booking.confirmationTitle);
      setText('#form-success-text', booking.confirmationText);
      var email = data.contact && data.contact.email;
      var instagram = data.contact && data.contact.instagram;
      var instagramURL = data.contact && data.contact.instagramUrl;
      setText('#booking-email-value', email);
      setText('#booking-instagram-value', instagram);
      var emailLink = document.querySelector('#booking-email');
      var instagramLink = document.querySelector('#booking-instagram');
      if (emailLink && email) emailLink.href = 'mailto:' + email;
      if (instagramLink && instagramURL) instagramLink.href = instagramURL;
    }
    setText('#footer-copy', data.footer && data.footer.copyright);
  }

  function startPageScript() {
    var script = document.createElement('script');
    script.src = root + 'js/' + (bookingPage ? 'booking.js?v=20261211-4' : 'main.js?v=20261211-2');
    document.body.appendChild(script);
  }

  fetch(root + 'content/portfolio.json', { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('Content request failed');
      return response.json();
    })
    .then(function (content) {
      window.SITE_DATA = normalize(content);
      applyPageCopy(window.SITE_DATA);
    })
    .catch(function () {
      window.SITE_DATA = fallback;
      applyPageCopy(fallback);
    })
    .then(startPageScript);
}());
