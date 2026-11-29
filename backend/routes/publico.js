// Rutas sin login: la página de descarga que ven tus clientes y las descargas
// firmadas del panel. Solo entregan la última versión de la app del link.
const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const github = require('../services/github');
const apps = require('./apps');

const router = express.Router();

const limiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
router.use(limiter);

function findLink(token) {
  const data = apps.load();
  const link = data.links.find((l) => l.token === token && l.activo);
  if (!link) return null;
  const app = data.apps.find((a) => a.repo === link.repo);
  return app ? { data, link, app } : null;
}

// Descarga firmada desde el panel (ver POST /api/apps/descarga).
router.get('/dl/:t', async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(req.params.t, process.env.JWT_SECRET, { audience: 'apps-dl' });
  } catch {
    return res.status(401).json({ error: 'El link de descarga venció. Vuelve a intentarlo desde el panel.' });
  }
  try {
    await github.streamAsset(payload.repo, payload.assetId, res);
  } catch (err) {
    if (!res.headersSent) res.status(err.status === 404 ? 404 : 502).json({ error: 'No se pudo descargar el archivo' });
  }
});

// Información que ve el cliente: nombre de la app y su última versión.
router.get('/:token', async (req, res) => {
  const found = findLink(req.params.token);
  if (!found) return res.status(404).json({ error: 'Este link no existe o fue desactivado' });
  try {
    const info = await github.repoInfo(found.app.repo);
    const ultima = info.versiones.find((v) => !v.prerelease && v.archivos.length) || null;
    res.json({
      app: found.app.nombre,
      tipo: found.app.tipo,
      cliente: found.link.cliente,
      version: ultima && {
        nombre: ultima.nombre,
        fecha: ultima.fecha,
        notas: ultima.notas,
        archivos: ultima.archivos.map(({ id, nombre, tamano }) => ({ id, nombre, tamano })),
      },
    });
  } catch {
    res.status(502).json({ error: 'No se pudo cargar la app. Intenta más tarde.' });
  }
});

router.get('/:token/descargar/:assetId', async (req, res) => {
  const found = findLink(req.params.token);
  if (!found) return res.status(404).json({ error: 'Este link no existe o fue desactivado' });
  try {
    const info = await github.repoInfo(found.app.repo);
    const ultima = info.versiones.find((v) => !v.prerelease && v.archivos.length);
    if (!ultima?.archivos.some((a) => String(a.id) === req.params.assetId)) {
      return res.status(404).json({ error: 'Archivo no disponible' });
    }
    found.link.descargas = (found.link.descargas || 0) + 1;
    found.link.ultimaDescarga = new Date().toISOString();
    apps.save(found.data);
    await github.streamAsset(found.app.repo, req.params.assetId, res);
  } catch {
    if (!res.headersSent) res.status(502).json({ error: 'No se pudo descargar el archivo' });
  }
});

module.exports = router;
