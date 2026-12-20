const ADMIN_PATH = /^\/admin(?:\/|$)/;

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

async function matches(credentials, env) {
  if (!credentials || !env.ADMIN_USER || !env.ADMIN_PASS) return false;
  const [actualUser, actualPass] = await Promise.all([
    digest(credentials.username),
    digest(credentials.password),
  ]);
  const [expectedUser, expectedPass] = await Promise.all([
    digest(env.ADMIN_USER),
    digest(env.ADMIN_PASS),
  ]);
  return equalBytes(actualUser, expectedUser) && equalBytes(actualPass, expectedPass);
}

export async function onRequest(context) {
  const { pathname } = new URL(context.request.url);

  if (!ADMIN_PATH.test(pathname)) return context.next();
  if (!(await matches(decodeCredentials(context.request), context.env))) return unauthorized();

  return context.next();
}
