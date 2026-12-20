# the’apostrophe portfolio

A static photography portfolio for portraits, studio days, street work, and
friends. The public pages can be opened directly from `index.html` or served from
the repository root; the optional protected CMS deployment uses a standalone
Cloudflare Worker route as documented in `CLOUDFLARE.md`.

## Site

- **Intro and hero:** the approved no-tagline PNG lockup shows the golden
  apostrophe. The hero has five slides and retains the scroll animation: the
  full lockup fades while a separate white icon moves into the navigation.
  The Analog Nights frame is not in the hero; the Night series remains intact.
- **Series:** all 34 active frames across the same seven chapters.
- **Muses:** temporarily hidden, with all five subjects and photo reels preserved. Remove `hidden` from the Muses section, navigation entries, and marker in `index.html` and `contact/index.html` to restore it.
- **About and contact:** copy is loaded from the CMS-managed
  `content/portfolio.json` file, with `js/data.js` retained as a local fallback.
- **Contact:** `contact@theapostrophe.media` opens a mail link; Instagram links
  to `@theapostrophemedia`.
- **Footer:** uses the white wordmark watermark PNG.

The hero keeps `park-4` as the Dusk Wanderer feature. City Noir credits Umair;
`park-4` is credited to Hasib and the other Dusk Wanderer frames to Ahanaf.

## Branding assets

The intro and hero lockup use the optimized `assets/wordmark-1600.png`, generated from
`theapostrophe-logo-kit/no-tagline-ivory-transparent.png` and retaining the
golden apostrophe. The original remains unchanged. Standalone marks (favicon, navigation, contact, and the
scroll handoff) use `theapostrophe-logo-kit/icon-white.png`. The footer uses
`theapostrophe-logo-kit/watermarks/watermark-wordmark-white.png`.

Photo pages use responsive, watermarked WebP renditions from:

```text
assets/img/watermarked/<frame-id>-400.webp
assets/img/watermarked/<frame-id>-640.webp
assets/img/watermarked/<frame-id>-960.webp
assets/img/watermarked/<frame-id>-1280.webp
assets/img/watermarked/<frame-id>-1600.webp
assets/img/watermarked/<frame-id>-<up-to-2400>.webp
```

The site uses `srcset`/`sizes` to select renditions for each viewport. The
original source uploads at the repository root remain unchanged. To regenerate
photo renditions after changing the active image manifest, run:

```sh
python3 scripts/generate_watermarked.py
```

The script encodes at WebP quality 80 and requires Node.js and ImageMagick (`convert` and `identify`); it reads
`js/data.js` and `js/sizes.js` and does not modify source uploads.

## Editing and local preview

The production content source is `content/portfolio.json`, which is managed through
Sveltia CMS at `/admin/` after the standalone Cloudflare Worker route is configured. The CMS
can reorder, add, remove, and edit alt text for series images, as well as edit hero,
About, Book Now, contact, and footer copy. `js/data.js` remains as a local-preview
fallback and archive manifest; keep `js/sizes.js` in sync when adding responsive
image renditions.

See [`CLOUDFLARE.md`](CLOUDFLARE.md) for the required Basic Auth and GitHub OAuth
variables. `/admin` is intentionally absent from public navigation and the sitemap,
and is disallowed in `robots.txt`.

To serve the site locally on port 8080:

```sh
python3 -m http.server 8080 --bind 0.0.0.0
```

Keyboard controls: `←` / `→` change hero slides or move through a focused strip;
`F` toggles focus mode; `Esc` closes the viewer or exits focus mode.

The site disables image dragging and the context menu on displayed photos and
logo images as lightweight deterrents, not copy protection. Screenshots, direct
image URLs, source inspection, and browser tools can still save or reproduce
images. `prefers-reduced-motion` is respected.

## Booking page

The booking page is at `contact/`. Its form submits in the background to Formspree
and shows inline success or failure feedback without opening an email app. Confirm
response-time and travel policies before launch.

## Static asset caching

The public files are served from GitHub Pages. The protected `/admin` route is
intercepted by the standalone Cloudflare Worker route described in
[`CLOUDFLARE.md`](CLOUDFLARE.md); GitHub Pages itself remains static and unchanged.

The one-year immutable cache policy requires a CDN or hosting layer that supports
custom response headers. If configured there, set `Cache-Control: public,
max-age=31536000, immutable` only for versioned static assets, and change their URL
version whenever their content changes. Do not apply that policy to HTML or
unversioned image URLs.
