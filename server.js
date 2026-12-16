const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

// Load .env manually (zero external dependencies)
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' https://cdn.myanimelist.net https://*.myanimelist.net",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function fetchPlanToWatch(username, clientId) {
  const items = [];
  let nextUrl =
    `https://api.myanimelist.net/v2/users/${encodeURIComponent(username)}/animelist` +
    `?status=plan_to_watch&fields=mean,num_episodes,main_picture,list_status,genres,status&limit=100&nsfw=true`;

  // Fetch up to 5 pages (500 animes) to stay fast and safe
  let pages = 0;
  while (nextUrl && pages < 5) {
    pages += 1;
    const response = await fetch(nextUrl, {
      headers: {
        'X-MAL-CLIENT-ID': clientId,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      const err = new Error(`MAL API error (${response.status}): ${errorText}`);
      err.status = response.status;
      throw err;
    }

    const payload = await response.json();
    if (Array.isArray(payload.data)) {
      for (const entry of payload.data) {
        if (entry.list_status?.status && entry.list_status.status !== 'plan_to_watch') {
          continue;
        }
        const node = entry.node || {};
        if (node.status === 'not_yet_aired') {
          continue;
        }
        items.push({
          id: node.id,
          title: node.title,
          mean: typeof node.mean === 'number' ? node.mean : null,
          episodes: typeof node.num_episodes === 'number' ? node.num_episodes : 0,
          image: node.main_picture?.medium || node.main_picture?.large || '',
          genres: Array.isArray(node.genres) ? node.genres.map((g) => g.name) : [],
        });
      }
    }

    nextUrl = payload.paging?.next || null;
  }

  return items;
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, '.' + safePath);
  if (resolved !== PUBLIC_DIR && !resolved.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, SECURITY_HEADERS);
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      hasServerClientId: Boolean(process.env.MAL_CLIENT_ID && process.env.MAL_CLIENT_ID !== 'seu_client_id_aqui'),
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/plan-to-watch') {
    const username = (url.searchParams.get('username') || '').trim();
    const clientId = process.env.MAL_CLIENT_ID || '';

    if (!username || !/^[a-zA-Z0-9_-]{2,30}$/.test(username)) {
      return sendJson(res, 400, { error: 'Informe um nome de usuário válido do MyAnimeList.' });
    }
    if (!clientId || clientId === 'seu_client_id_aqui') {
      return sendJson(res, 500, {
        error: 'MAL_CLIENT_ID não configurado no servidor (.env).',
      });
    }

    try {
      const animes = await fetchPlanToWatch(username, clientId);
      return sendJson(res, 200, { username, total: animes.length, animes });
    } catch (err) {
      const status = err.status || 502;
      if (status === 404) {
        return sendJson(res, 404, { error: `Usuário "${username}" não encontrado no MyAnimeList.` });
      }
      if (status === 403 || status === 401) {
        return sendJson(res, status, {
          error: 'Client ID inválido ou lista do usuário é privada.',
        });
      }
      return sendJson(res, 502, { error: err.message || 'Erro ao consultar a API do MyAnimeList.' });
    }
  }

  if (req.method === 'GET') {
    return serveStatic(url.pathname, res);
  }

  res.writeHead(405);
  res.end('Method Not Allowed');
});

server.listen(PORT, () => {
  console.log(`MAL Plan to Watch rodando em http://localhost:${PORT}`);
});
