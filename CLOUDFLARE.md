# Private Sveltia CMS setup

The admin panel is intentionally not linked from the public site. It is served at
`/admin/` and is protected by two independent checks:

1. `functions/_middleware.js` requires HTTP Basic Authentication for `/admin` and
   every `/admin/*` request. It fails closed when the credentials are missing.
2. After the gate, Sveltia CMS uses GitHub OAuth through
   `/admin/oauth/auth`. The OAuth callback exchanges the code server-side and
   verifies that the signed-in GitHub account has push, maintain, or admin
   permission on the configured repository before returning a token to Sveltia.

The project must be deployed as a **Cloudflare Pages** project for the `functions/`
directory and `wrangler.toml` to run. GitHub Pages serves the static files but does
not execute Cloudflare Pages Functions, so it cannot enforce this protection.

## Required Cloudflare variables and secrets

Set these in the Cloudflare Pages project under **Settings → Environment variables**
for the Production environment. Mark credentials as encrypted secrets.

| Name | Type | Value |
| --- | --- | --- |
| `ADMIN_USER` | Secret | The private admin username |
| `ADMIN_PASS` | Secret | The private admin password |
| `GITHUB_CLIENT_ID` | Variable | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | Secret | GitHub OAuth App client secret |
| `GITHUB_REPO` | Variable | `waimeerchowdhury-max/Portfolio` |
| `ALLOWED_DOMAINS` | Variable | `theapostrophe.media` (include `www.theapostrophe.media` only if it is also an intended CMS origin) |
| `OAUTH_REDIRECT_URI` | Variable | `https://theapostrophe.media/admin/oauth/callback` |

The exact Basic Auth names are **`ADMIN_USER`** and **`ADMIN_PASS`**. They are
never included in the repository or sent to the browser.

Equivalent Wrangler commands, using the actual Pages project name, are:

```sh
npx wrangler pages secret put ADMIN_USER --project-name theapostrophe-media
npx wrangler pages secret put ADMIN_PASS --project-name theapostrophe-media
npx wrangler pages secret put GITHUB_CLIENT_SECRET --project-name theapostrophe-media
```

The remaining non-secret values can be added in the Pages dashboard or with the
Wrangler Pages environment-variable options.

## GitHub OAuth App

Create a GitHub OAuth App with:

- Homepage URL: `https://theapostrophe.media`
- Authorization callback URL: `https://theapostrophe.media/admin/oauth/callback`

The OAuth App requests the `repo` scope because Sveltia commits content and media
to the repository. The callback worker independently checks the repository API's
`permissions.push`, `permissions.maintain`, or `permissions.admin` value, so a
GitHub account with read-only access is rejected before Sveltia receives a token.

After deploying, open `https://theapostrophe.media/admin/` and enter the Basic Auth
credentials. The Sveltia sign-in screen then provides the GitHub OAuth step.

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
