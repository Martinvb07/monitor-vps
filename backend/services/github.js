// Cliente mínimo de la API de GitHub para "Mis Apps".
// Usa GITHUB_TOKEN (token fine-grained con permiso de lectura en Contents
// y Metadata de tus repos) para poder ver repos privados y bajar sus releases.

const { Readable } = require('stream');

const API = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/$/, '');
const USER = () => process.env.GITHUB_USER || process.env.NEXT_PUBLIC_GITHUB_USER || '';

function headers(extra = {}) {
  const h = {
    'User-Agent': 'MartinHQ-Monitor',
    'X-GitHub-Api-Version': '2022-11-28',
    Accept: 'application/vnd.github+json',
    ...extra,
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function gh(path) {
  const res = await fetch(`${API}${path}`, { headers: headers() });
  if (!res.ok) {
    const err = new Error(`GitHub ${res.status} en ${path}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// Caché simple en memoria para no gastar el límite de la API en cada recarga.
const cache = new Map();
async function cached(key, ttlMs, fn) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  const value = await fn();
  cache.set(key, { value, exp: Date.now() + ttlMs });
  return value;
}
function clearCache() { cache.clear(); }

function firstLine(msg = '') { return msg.split('\n')[0].trim(); }

async function repoInfo(repo) {
  return cached(`repo:${repo}`, 120_000, async () => {
    const owner = USER();
    const [info, commits, releases] = await Promise.all([
      gh(`/repos/${owner}/${repo}`),
      gh(`/repos/${owner}/${repo}/commits?per_page=8`).catch(() => []),
      gh(`/repos/${owner}/${repo}/releases?per_page=6`).catch(() => []),
    ]);
    return {
      repo,
      privado: !!info.private,
      descripcion: info.description || '',
      lenguaje: info.language || null,
      url: info.html_url,
      actualizado: info.pushed_at,
      ramaPrincipal: info.default_branch,
      commits: commits.map((c) => ({
        sha: c.sha.slice(0, 7),
        mensaje: firstLine(c.commit?.message),
        fecha: c.commit?.author?.date,
        url: c.html_url,
      })),
      versiones: releases.filter((r) => !r.draft).map((r) => ({
        id: r.id,
        tag: r.tag_name,
        nombre: r.name || r.tag_name,
        notas: r.body || '',
        fecha: r.published_at || r.created_at,
        prerelease: !!r.prerelease,
        archivos: (r.assets || []).map((a) => ({
          id: a.id,
          nombre: a.name,
          tamano: a.size,
          descargas: a.download_count,
        })),
      })),
    };
  });
}

// Busca un archivo y comprueba que pertenece al repo indicado.
async function assetInfo(repo, assetId) {
  return gh(`/repos/${USER()}/${repo}/releases/assets/${encodeURIComponent(assetId)}`);
}

// Descarga el archivo desde GitHub y lo pasa al navegador sin guardarlo en disco.
// GitHub responde con una redirección a su almacenamiento: la seguimos a mano
// para no reenviar el token a otro dominio.
async function streamAsset(repo, assetId, res) {
  const meta = await assetInfo(repo, assetId);
  let r = await fetch(`${API}/repos/${USER()}/${repo}/releases/assets/${meta.id}`, {
    headers: headers({ Accept: 'application/octet-stream' }),
    redirect: 'manual',
  });
  if (r.status >= 300 && r.status < 400) {
    r = await fetch(r.headers.get('location'), { headers: { 'User-Agent': 'MartinHQ-Monitor' } });
  }
  if (!r.ok || !r.body) throw Object.assign(new Error('No se pudo descargar el archivo'), { status: 502 });

  const safeName = meta.name.replace(/["\\\r\n]/g, '_');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  if (r.headers.get('content-length')) res.setHeader('Content-Length', r.headers.get('content-length'));
  Readable.fromWeb(r.body).pipe(res);
}

module.exports = { repoInfo, assetInfo, streamAsset, clearCache, USER };
