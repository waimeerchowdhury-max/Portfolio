const ADMIN_PATH = /^\/admin(?:\/|$)/;
const PROVIDER = 'github';
const STATE_COOKIE = 'sveltia-oauth-state';
const DEFAULT_SCOPE = 'repo';

function unauthorized() {
  return new Response('Unauthorized', {
    status: 401,
    headers: {
      'Cache-Control': 'no-store',
      'WWW-Authenticate': 'Basic realm="Restricted", charset="UTF-8"',
    },
  });
}

function decodeCredentials(request) {
  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Basic ')) return null;

  try {
    const decoded = atob(header.slice(6));
    const separator = decoded.indexOf(':');
    if (separator < 0) return null;
    return {
      username: decoded.slice(0, separator),
      password: decoded.slice(separator + 1),
    };
  } catch {
    return null;
  }
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

function equalBytes(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

async function hasBasicAuth(credentials, env) {
  if (!credentials || !env.ADMIN_USER || !env.ADMIN_PASS) return false;

  const [actualUser, actualPass, expectedUser, expectedPass] = await Promise.all([
    digest(credentials.username),
    digest(credentials.password),
    digest(env.ADMIN_USER),
    digest(env.ADMIN_PASS),
  ]);

  return equalBytes(actualUser, expectedUser) && equalBytes(actualPass, expectedPass);
}

function serialize(value) {
  return JSON.stringify(value ?? null).replaceAll('<', '\\u003c');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function domainPatterns(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .map((item) => {
      const escaped = escapeRegExp(item).split('\\*').join('.+');
      return new RegExp(`^${escaped}$`);
    });
}

function allowedHostname(hostname, env) {
  const patterns = domainPatterns(env.ALLOWED_DOMAINS);
  return patterns.length > 0 && patterns.some((pattern) => pattern.test(hostname.toLowerCase()));
}

function errorHTML(errorCode, error, env) {
  return outputHTML({ env, errorCode, error });
}

function outputHTML({ env, token, error, errorCode }) {
  const status = token ? 'success' : 'error';
  const content = token
    ? { provider: PROVIDER, token }
    : { provider: PROVIDER, error: error || 'Authentication failed.', errorCode };
  const handshake = `authorizing:${PROVIDER}`;
  const message = `authorization:${PROVIDER}:${status}:${JSON.stringify(content)}`;
  const trusted = domainPatterns(env.ALLOWED_DOMAINS).map((pattern) => pattern.source);

  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Authorization</title></head>
<body><script>
(() => {
  const trustedPatterns = ${serialize(trusted)};
  const handshake = ${serialize(handshake)};
  const message = ${serialize(message)};
  const isTrusted = (origin) => {
    try {
      const hostname = new URL(origin).hostname.toLowerCase();
      return trustedPatterns.some((pattern) => new RegExp(pattern).test(hostname));
    } catch {
      return false;
    }
  };
  window.addEventListener('message', ({ data, origin }) => {
    if (data !== handshake || !isTrusted(origin)) return;
    window.opener?.postMessage(message, origin);
  });
  window.opener?.postMessage(handshake, '*');
})();
</script></body></html>`, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      'Content-Type': 'text/html; charset=UTF-8',
      'Referrer-Policy': 'no-referrer',
      'Set-Cookie': `${STATE_COOKIE}=deleted; HttpOnly; Max-Age=0; Path=/admin/oauth; SameSite=Lax; Secure`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function redirectURI(request, env) {
  return env.OAUTH_REDIRECT_URI || new URL('/admin/oauth/callback', request.url).href;
}

function readCookie(request, name) {
  const cookies = request.headers.get('Cookie') || '';
  const match = cookies.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=UTF-8',
      ...headers,
    },
  });
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;

  try {
    if (!allowedHostname(new URL(origin).hostname, env)) return null;
  } catch {
    return null;
  }

  return {
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Accept, Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
  };
}

function repoParts(env) {
  const value = String(env.GITHUB_REPO || '');
  const match = value.match(/^([^/]+)\/([^/]+)$/);
  return match ? match.slice(1) : null;
}

async function tokenRequest(body, env) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return null;

  try {
    return await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'theapostrophe-sveltia-auth',
      },
      body: JSON.stringify({
        ...body,
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
      }),
    });
  } catch {
    return null;
  }
}

async function hasWriteAccess(token, env) {
  const parts = repoParts(env);
  if (!parts) return false;
  const [owner, repository] = parts;

  try {
    const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'theapostrophe-sveltia-auth',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    if (!response.ok) return false;

    const result = await response.json();
    const permissions = result.permissions || {};
    return permissions.push === true || permissions.maintain === true || permissions.admin === true;
  } catch {
    return false;
  }
}

async function handleAuthorize(request, env) {
  const url = new URL(request.url);
  const siteDomain = url.searchParams.get('site_id') || url.hostname;

  if (!allowedHostname(siteDomain, env)) {
    return errorHTML('UNSUPPORTED_DOMAIN', 'This site is not allowed to use this authorization service.', env);
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !repoParts(env)) {
    return errorHTML('MISCONFIGURED_CLIENT', 'Authorization is not configured.', env);
  }

  const state = crypto.randomUUID().replaceAll('-', '');
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: redirectURI(request, env),
    scope: DEFAULT_SCOPE,
    state,
  });

  return new Response(null, {
    status: 302,
    headers: {
      'Cache-Control': 'no-store',
      Location: `https://github.com/login/oauth/authorize?${params}`,
      'Set-Cookie': `${STATE_COOKIE}=${encodeURIComponent(state)}; HttpOnly; Max-Age=600; Path=/admin/oauth; SameSite=Lax; Secure`,
    },
  });
}

async function handleCallback(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const savedState = readCookie(request, STATE_COOKIE);

  if (!code || !state || !savedState || state !== savedState) {
    return errorHTML('CSRF_DETECTED', 'Authorization could not be verified.', env);
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !repoParts(env)) {
    return errorHTML('MISCONFIGURED_CLIENT', 'Authorization is not configured.', env);
  }

  const response = await tokenRequest({ code, redirect_uri: redirectURI(request, env) }, env);
  let result = null;
  try { result = await response?.json(); } catch { /* handled below */ }
  const token = result?.access_token;

  if (!response?.ok || !token) {
    return errorHTML('TOKEN_REQUEST_FAILED', 'GitHub authorization failed.', env);
  }
  if (!(await hasWriteAccess(token, env))) {
    return errorHTML('INSUFFICIENT_REPOSITORY_ACCESS', 'This GitHub account does not have write access to the site repository.', env);
  }

  return outputHTML({ env, token });
}

async function handleRefresh(request, env) {
  const headers = corsHeaders(request, env);
  if (!headers) return json({ error: 'unsupported_domain' }, 403);

  let params;
  try { params = await request.json(); } catch { params = null; }
  if (params?.grant_type !== 'refresh_token' || typeof params.refresh_token !== 'string' || !params.refresh_token) {
    return json({ error: 'invalid_request' }, 400, headers);
  }

  const response = await tokenRequest({
    grant_type: 'refresh_token',
    refresh_token: params.refresh_token,
  }, env);
  let result = null;
  try { result = await response?.json(); } catch { /* handled below */ }
  if (!response || !result) return json({ error: 'token_request_failed' }, 502, headers);

  if (result.access_token && !(await hasWriteAccess(result.access_token, env))) {
    return json({ error: 'insufficient_repository_access' }, 403, headers);
  }
  return json(result, response.status, headers);
}

async function fetchAdminOrigin(request) {
  const url = new URL(request.url);

  // GitHub Pages directory resolution can differ for a bare /admin request.
  // Redirecting after authentication makes /admin and /admin/ resolve consistently.
  if (url.pathname === '/admin') {
    url.pathname = '/admin/';
    return Response.redirect(url.href, 308);
  }

  return fetch(request);
}

async function handleAdmin(request, env) {
  if (!(await hasBasicAuth(decodeCredentials(request), env))) return unauthorized();

  const url = new URL(request.url);
  const isAuthPath = url.pathname.endsWith('/auth');
  const isCallbackPath = url.pathname.endsWith('/callback');

  if (isAuthPath && request.method === 'GET') return handleAuthorize(request, env);
  if (isCallbackPath && request.method === 'GET') return handleCallback(request, env);
  if (isAuthPath && request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) || {} });
  }
  if (isAuthPath && request.method === 'POST') return handleRefresh(request, env);

  return fetchAdminOrigin(request);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // The route is intentionally broad enough for /admin*, but only the exact
    // /admin and /admin/* paths are private. Everything else passes untouched.
    if (!ADMIN_PATH.test(url.pathname)) return fetch(request);
    return handleAdmin(request, env);
  },
};
