# Private Sveltia CMS setup

The public site is hosted by **GitHub Pages**. The custom domain
`theapostrophe.media` is proxied through Cloudflare, so Cloudflare can run a
standalone Worker on the `/admin*` route before the request reaches GitHub Pages.

The admin panel is intentionally not linked from the public site. It is served at
`/admin/` and protected by two independent checks:

1. `cloudflare/worker.js` requires HTTP Basic Authentication for `/admin` and
   every `/admin/*` request. It fails closed when the credentials are missing.
2. After the gate, Sveltia CMS uses GitHub OAuth through
   `/admin/oauth/auth`. The OAuth callback exchanges the code server-side and
   verifies that the signed-in GitHub account has push, maintain, or admin
   permission on the configured repository before returning a token to Sveltia.

## Deploy the standalone Worker

The root `wrangler.toml` deploys `cloudflare/worker.js` as a regular Cloudflare
Worker and binds it to this route:

```text
theapostrophe.media/admin*
```

Deploy it from the repository root with:

```sh
npx wrangler login
npx wrangler deploy
```

The Cloudflare zone for `theapostrophe.media` must be active, and the DNS record
for the domain must remain proxied through Cloudflare (orange cloud). If you do
not want to manage the route in `wrangler.toml`, add the same route in the Worker
Dashboard under **Triggers → Routes**.

The Worker passes every request outside `/admin` and `/admin/*` directly through
to the existing GitHub Pages origin. It does not alter the public site, its
navigation, or its static asset requests.

## Required Worker variables and secrets

Set these on the **Worker**, not in GitHub Pages or Cloudflare Pages. In the
Cloudflare dashboard, use **Workers & Pages → theapostrophe-admin-gateway →
Settings → Variables and Secrets**. Mark credentials as encrypted secrets.

| Name | Type | Value |
| --- | --- | --- |
| `ADMIN_USER` | Secret | The private admin username |
| `ADMIN_PASS` | Secret | The private admin password |
| `GITHUB_CLIENT_ID` | Variable | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | Secret | GitHub OAuth App client secret |
| `GITHUB_REPO` | Variable | `waimeerchowdhury-max/Portfolio` |
| `ALLOWED_DOMAINS` | Variable | `theapostrophe.media` |
| `OAUTH_REDIRECT_URI` | Variable | `https://theapostrophe.media/admin/oauth/callback` |

The exact Basic Auth names are **`ADMIN_USER`** and **`ADMIN_PASS`**. They are
never included in the repository or sent to the browser.

Set the three secrets with Wrangler:

```sh
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASS
npx wrangler secret put GITHUB_CLIENT_SECRET
```

Set the remaining non-secret values in the Worker dashboard, or with the
corresponding Wrangler secret/variable commands for your preferred workflow.
Deploy again after changing Worker variables if the dashboard does not apply the
new values immediately.

## GitHub OAuth App

Create a GitHub OAuth App with:

- Homepage URL: `https://theapostrophe.media`
- Authorization callback URL: `https://theapostrophe.media/admin/oauth/callback`

The Worker requests the `repo` scope because Sveltia commits content and media to
the repository. The callback independently checks the repository API's
`permissions.push`, `permissions.maintain`, or `permissions.admin` value, so a
GitHub account with read-only access is rejected before Sveltia receives a token.

After deployment and variable setup, open `https://theapostrophe.media/admin/` and
enter the Basic Auth credentials. The Sveltia sign-in screen then provides the
GitHub OAuth step.

## CMS content model

`admin/config.yml` manages `content/portfolio.json`. The site loads that JSON before
its page scripts, with the existing `js/data.js` manifest as a local-preview fallback.
The CMS exposes:

- Hero headline, subhead, slides, focal positions, and alt text.
- Series titles, featured people, and nested image lists.
- Drag-and-drop reordering, adding, removing, and alt-text editing for each series image.
- About bio, portrait, stats, Book Now copy, contact details, and footer text.
- The footer “Based In” field, which also supplies the home contact card location.

Uploaded images use `assets/img/watermarked/` so the CMS can display them directly
on the static site. Existing generated responsive renditions continue to use their
normal `srcset` behavior; newly uploaded single files use a direct image URL until
responsive renditions are generated for them.
