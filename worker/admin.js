const SESSION_COOKIE = 'hg_admin_session';
const SESSION_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_LIMIT = 8;
const PASSWORD_ITERATIONS = 310000;
const ADMIN_KINDS = new Set(['announcements', 'tags', 'links', 'videos']);
const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff'
};

function response(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}

function fail(message, status, headers = {}) {
  return response({ error: message }, status, headers);
}

function databaseUnavailable(env) {
  return !env || !env.DB;
}

function secretAvailable(value) {
  return typeof value === 'string' && new TextEncoder().encode(value).length >= 32;
}

function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function unhex(value) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return new Uint8Array();
  return Uint8Array.from(value.match(/.{2}/g), (byte) => parseInt(byte, 16));
}

function randomHex(bytes = 32) {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return hex(value);
}

async function digestHex(bytes) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    hash: 'SHA-256',
    salt: unhex(salt),
    iterations: PASSWORD_ITERATIONS
  }, key, 256);
  return hex(new Uint8Array(bits));
}

function safeEqual(a, b) {
  const left = new TextEncoder().encode(String(a));
  const right = new TextEncoder().encode(String(b));
  let mismatch = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) mismatch |= (left[i] || 0) ^ (right[i] || 0);
  return mismatch === 0;
}

function originAllowed(request, url) {
  return request.headers.get('Origin') === url.origin;
}

function cookieValue(request, name) {
  const cookie = request.headers.get('Cookie') || '';
  for (const part of cookie.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return '';
}

function cookieHeader(token, maxAge) {
  return `${SESSION_COOKIE}=${token}; Path=/api/admin; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

async function sessionFor(request, env) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!/^[0-9a-f]{64}$/i.test(token)) return null;
  const tokenHash = await digestHex(new TextEncoder().encode(token));
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    `SELECT admin_sessions.user_id, admin_sessions.expires_at, admin_users.username
     FROM admin_sessions
     JOIN admin_users ON admin_users.id = admin_sessions.user_id
     WHERE admin_sessions.token_hash = ? AND admin_sessions.expires_at > ?`
  ).bind(tokenHash, now).first();
  return row || null;
}

async function makeSession(env, userId) {
  const token = randomHex();
  const tokenHash = await digestHex(new TextEncoder().encode(token));
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_SECONDS;
  await env.DB.prepare(
    'INSERT INTO admin_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).bind(tokenHash, userId, expiresAt, new Date().toISOString()).run();
  return { token, expiresAt };
}

async function readJson(request, maxBytes = 32768) {
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > maxBytes) throw new Error('Request body is too large');
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new Error('Request body is too large');
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object');
    return value;
  } catch {
    throw new Error('Invalid JSON body');
  }
}

function cleanText(value, maxLength, field, required = false) {
  if (typeof value !== 'string') {
    if (!required && (value === undefined || value === null)) return '';
    throw new Error(`Invalid ${field}`);
  }
  const text = value.trim();
  if ((required && !text) || text.length > maxLength) throw new Error(`Invalid ${field}`);
  return text;
}

function safeUrl(value, field, optional = false) {
  const text = cleanText(value, 2048, field);
  if (!text && optional) return '';
  let url;
  try { url = new URL(text); }
  catch { throw new Error(`Invalid ${field}`); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(`Invalid ${field}`);
  return url.href;
}

function safeRelativeOrHttpUrl(value, field) {
  const text = cleanText(value, 2048, field);
  if (!text) return '';
  if (text.startsWith('/') && !text.startsWith('//')) return text;
  return safeUrl(text, field);
}

function normalizeItem(kind, input) {
  switch (kind) {
    case 'announcements':
      return {
        title: cleanText(input.title, 160, 'title', true),
        body: cleanText(input.body, 4000, 'body', true),
        href: safeRelativeOrHttpUrl(input.href, 'href'),
        is_enabled: input.is_enabled === false ? 0 : 1,
        sort_order: Math.max(-10000, Math.min(10000, Number(input.sort_order) || 0))
      };
    case 'tags':
      return {
        name: cleanText(input.name, 80, 'name', true),
        category: cleanText(input.category, 80, 'category'),
        query: cleanText(input.query || input.name, 120, 'query', true),
        is_enabled: input.is_enabled === false ? 0 : 1
      };
    case 'links':
      return {
        title: cleanText(input.title, 160, 'title', true),
        url: safeUrl(input.url, 'url'),
        description: cleanText(input.description, 1000, 'description'),
        is_enabled: input.is_enabled === false ? 0 : 1,
        sort_order: Math.max(-10000, Math.min(10000, Number(input.sort_order) || 0))
      };
    case 'videos':
      return {
        title: cleanText(input.title, 200, 'title', true),
        url: safeUrl(input.url, 'url'),
        cover: safeUrl(input.cover, 'cover', true),
        description: cleanText(input.description, 4000, 'description'),
        tags: Array.isArray(input.tags)
          ? input.tags.slice(0, 20).map((tag) => cleanText(tag, 80, 'tag', true))
          : cleanText(input.tags, 1000, 'tags').split(/[,，\n]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 20),
        is_enabled: input.is_enabled === false ? 0 : 1
      };
    default:
      throw new Error('Unsupported content type');
  }
}

async function listContent(env, kind, publicOnly = false) {
  const sql = publicOnly
    ? 'SELECT id, payload FROM admin_content WHERE kind = ? AND is_enabled = 1 ORDER BY sort_order ASC, updated_at DESC'
    : 'SELECT id, payload, is_enabled, sort_order, updated_at FROM admin_content WHERE kind = ? ORDER BY sort_order ASC, updated_at DESC';
  const result = await env.DB.prepare(sql).bind(kind).all();
  return (result.results || []).map((row) => {
    let payload;
    try { payload = JSON.parse(row.payload); }
    catch (error) {
      console.error('Invalid stored admin content JSON', { kind, id: row.id, error });
      return null;
    }
    return publicOnly ? { id: row.id, ...payload } : { id: row.id, ...payload, is_enabled: Boolean(row.is_enabled), sort_order: row.sort_order, updated_at: row.updated_at };
  }).filter(Boolean);
}

async function bootstrap(request, env, url) {
  if (request.method !== 'POST' || !originAllowed(request, url)) return fail('Forbidden', 403);
  if (!secretAvailable(env.ADMIN_BOOTSTRAP_TOKEN) || !secretAvailable(env.ADMIN_SESSION_SECRET)) {
    return fail('Admin bootstrap secrets are not configured', 503);
  }
  const supplied = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!safeEqual(supplied, env.ADMIN_BOOTSTRAP_TOKEN)) return fail('Forbidden', 403);
  const input = await readJson(request);
  const username = cleanText(input.username, 64, 'username', true);
  const password = cleanText(input.password, 256, 'password', true);
  if (!/^[a-zA-Z0-9_.-]{3,64}$/.test(username) || password.length < 12) {
    return fail('Username must be 3-64 safe characters and password must be at least 12 characters', 400);
  }
  const exists = await env.DB.prepare('SELECT id FROM admin_users LIMIT 1').first();
  if (exists) return fail('Admin is already initialized', 409);

  const salt = randomHex(16);
  const hash = await passwordHash(password, salt);
  const created = await env.DB.prepare(
    `INSERT INTO admin_users (id, username, password_hash, password_salt, created_at)
     SELECT 1, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM admin_users)`
  ).bind(username, hash, salt, new Date().toISOString()).run();
  if (!created.meta || created.meta.changes !== 1) return fail('Admin is already initialized', 409);
  const session = await makeSession(env, 1);
  return response({ ok: true, username }, 201, { 'set-cookie': cookieHeader(session.token, SESSION_SECONDS) });
}

async function login(request, env, url) {
  if (request.method !== 'POST' || !originAllowed(request, url)) return fail('Forbidden', 403);
  if (!secretAvailable(env.ADMIN_SESSION_SECRET)) return fail('Admin session secret is not configured', 503);
  const input = await readJson(request);
  const username = cleanText(input.username, 64, 'username', true);
  const password = cleanText(input.password, 256, 'password', true);
  const now = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(now / LOGIN_WINDOW_SECONDS) * LOGIN_WINDOW_SECONDS;
  const source = request.headers.get('CF-Connecting-IP') || 'unknown';
  const attemptKey = await digestHex(new TextEncoder().encode(env.ADMIN_SESSION_SECRET + '\n' + source));
  const attempts = await env.DB.prepare(
    'SELECT failures FROM admin_login_attempts WHERE attempt_key = ? AND window_start = ?'
  ).bind(attemptKey, windowStart).first();
  if (attempts && attempts.failures >= LOGIN_LIMIT) return fail('Too many login attempts; try again later', 429);

  const user = await env.DB.prepare(
    'SELECT id, username, password_hash, password_salt FROM admin_users WHERE username = ?'
  ).bind(username).first();
  const salt = user ? user.password_salt : '00000000000000000000000000000000';
  const hash = await passwordHash(password, salt);
  if (!user || !safeEqual(hash, user.password_hash)) {
    await env.DB.prepare(
      `INSERT INTO admin_login_attempts (attempt_key, window_start, failures) VALUES (?, ?, 1)
       ON CONFLICT(attempt_key, window_start) DO UPDATE SET failures = failures + 1`
    ).bind(attemptKey, windowStart).run();
    return fail('Invalid username or password', 401);
  }

  await env.DB.prepare('DELETE FROM admin_login_attempts WHERE attempt_key = ?').bind(attemptKey).run();
  await env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now).run();
  await env.DB.prepare('DELETE FROM admin_login_attempts WHERE window_start < ?').bind(now - 86400).run();
  const session = await makeSession(env, user.id);
  return response({ ok: true, username: user.username }, 200, { 'set-cookie': cookieHeader(session.token, SESSION_SECONDS) });
}

async function adminStatus() {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const upstream = await fetch('https://huangguoai.io/api/tags', {
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    return {
      worker: { status: 'ok' },
      upstream: { status: upstream.status, ok: upstream.ok, latency_ms: Date.now() - started }
    };
  } catch (error) {
    return {
      worker: { status: 'ok' },
      upstream: { status: 'error', ok: false, latency_ms: Date.now() - started, error: error.name === 'AbortError' ? 'timeout' : 'unavailable' }
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function adminStats(env) {
  const result = await env.DB.prepare(
    `SELECT day, route, request_count
     FROM worker_api_daily_stats
     WHERE day >= date('now', '-13 days')
     ORDER BY day DESC, route ASC`
  ).all();
  return result.results || [];
}

async function contentRoute(request, env, url, kind, id) {
  if (request.method === 'GET' && !id) return response({ items: await listContent(env, kind) });
  if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return fail('Method not allowed', 405, { Allow: 'GET, POST, PUT, DELETE' });
  if (!originAllowed(request, url)) return fail('Forbidden', 403);

  if (request.method === 'POST' && !id) {
    const item = normalizeItem(kind, await readJson(request));
    const itemId = crypto.randomUUID();
    await env.DB.prepare(
      'INSERT INTO admin_content (kind, id, payload, is_enabled, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(kind, itemId, JSON.stringify(item), item.is_enabled, item.sort_order || 0, new Date().toISOString()).run();
    return response({ item: { id: itemId, ...item } }, 201);
  }

  if (request.method === 'PUT' && id) {
    const item = normalizeItem(kind, await readJson(request));
    const result = await env.DB.prepare(
      `UPDATE admin_content SET payload = ?, is_enabled = ?, sort_order = ?, updated_at = ?
       WHERE kind = ? AND id = ?`
    ).bind(JSON.stringify(item), item.is_enabled, item.sort_order || 0, new Date().toISOString(), kind, id).run();
    if (!result.meta || result.meta.changes !== 1) return fail('Item not found', 404);
    return response({ item: { id, ...item } });
  }

  if (request.method === 'DELETE' && id) {
    const result = await env.DB.prepare('DELETE FROM admin_content WHERE kind = ? AND id = ?').bind(kind, id).run();
    if (!result.meta || result.meta.changes !== 1) return fail('Item not found', 404);
    return response({ ok: true });
  }
  return fail('Method not allowed', 405, { Allow: 'GET, POST, PUT, DELETE' });
}

export async function handleAdminRequest(request, env, url) {
  if (databaseUnavailable(env)) return fail('Admin database binding DB is not configured', 503);
  if (request.method === 'OPTIONS') return fail('Forbidden', 403);
  const path = url.pathname;
  try {
    if (path === '/api/admin/auth/bootstrap') return await bootstrap(request, env, url);
    if (path === '/api/admin/auth/login') return await login(request, env, url);

    if (path === '/api/admin/auth/logout' && request.method === 'POST') {
      if (!originAllowed(request, url)) return fail('Forbidden', 403);
      const session = await sessionFor(request, env);
      if (session) {
        const token = cookieValue(request, SESSION_COOKIE);
        const tokenHash = await digestHex(new TextEncoder().encode(token));
        await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run();
      }
      return response({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
    }

    const session = await sessionFor(request, env);
    if (!session) return fail('Authentication required', 401);
    if (path === '/api/admin/auth/me' && request.method === 'GET') return response({ username: session.username, expires_at: session.expires_at });
    if (path === '/api/admin/status' && request.method === 'GET') return response(await adminStatus());
    if (path === '/api/admin/stats' && request.method === 'GET') return response({ items: await adminStats(env) });

    const match = path.match(/^\/api\/admin\/(announcements|tags|links|videos)(?:\/([0-9a-f-]{36}))?$/i);
    if (match && ADMIN_KINDS.has(match[1])) return await contentRoute(request, env, url, match[1], match[2] || '');
    return fail('Not found', 404);
  } catch (error) {
    console.error('Admin request failed', { path, message: error && error.message });
    if (error instanceof SyntaxError) return fail('Invalid JSON body', 400);
    if (/^Invalid |Request body is too large|Expected an object/.test(error.message || '')) return fail(error.message, 400);
    return fail('Admin request failed', 500);
  }
}

export async function handleSiteData(request, env, url) {
  const routes = new Map([
    ['/api/site/announcements', 'announcements'],
    ['/api/site/tags', 'tags'],
    ['/api/site/links', 'links'],
    ['/api/site/videos', 'videos'],
    ['/api/site/directory', 'directory']
  ]);
  const kind = routes.get(url.pathname);
  if (!kind || request.method !== 'GET') return fail('Not found', 404);
  if (databaseUnavailable(env)) return fail('Site content database is not configured', 503, { 'access-control-allow-origin': '*' });
  try {
    if (kind === 'directory') {
      const [links, videos] = await Promise.all([
        listContent(env, 'links', true),
        listContent(env, 'videos', true)
      ]);
      return response({ links, videos }, 200, { 'access-control-allow-origin': '*' });
    }
    return response({ items: await listContent(env, kind, true) }, 200, { 'access-control-allow-origin': '*' });
  } catch (error) {
    console.error('Public admin content request failed', { path: url.pathname, message: error && error.message });
    return fail('Site content is temporarily unavailable', 500, { 'access-control-allow-origin': '*' });
  }
}

export async function recordWorkerApiRequest(env, pathname) {
  if (databaseUnavailable(env)) return;
  const route = pathname.startsWith('/api/category/') ? '/api/category'
    : pathname.startsWith('/api/ranks/') ? '/api/ranks'
      : pathname.startsWith('/api/topics') ? '/api/topics'
        : pathname.startsWith('/api/chigua') ? '/api/chigua'
          : pathname.startsWith('/api/search/') ? '/api/search'
            : pathname.startsWith('/api/detail/') ? '/api/detail'
              : pathname.startsWith('/api/play') ? '/api/play'
                : pathname.startsWith('/media') ? '/media'
                  : pathname.startsWith('/raw') ? '/raw'
                    : pathname.startsWith('/hls.js') ? '/hls.js'
                      : '/api/other';
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare(
    `INSERT INTO worker_api_daily_stats (day, route, request_count) VALUES (?, ?, 1)
     ON CONFLICT(day, route) DO UPDATE SET request_count = request_count + 1`
  ).bind(day, route).run();
}
