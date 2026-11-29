// "Mis Apps": tus proyectos, lo último que hiciste en cada uno, sus versiones
// (Releases de GitHub) y los links de descarga para clientes.
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const github = require('../services/github');

const router = express.Router();
const FILE = path.join(__dirname, '../data/apps.json');

const DEFAULT_APPS = [
  { repo: 'MiHato',                nombre: 'GanaderiaBH',       tipo: 'android' },
  { repo: 'ChiriAPP',              nombre: 'ChiriAPP',          tipo: 'android' },
  { repo: 'ReservaTuCancha_Movil', nombre: 'ReservaTuCancha',   tipo: 'android' },
  { repo: 'EduTool',               nombre: 'EduTool',           tipo: 'windows' },
  { repo: 'MySport',               nombre: 'MySport',           tipo: 'juego'   },
  { repo: 'ReportLink',            nombre: 'ReportLink',        tipo: 'java'    },
  { repo: 'BankDex',               nombre: 'BankDex',           tipo: 'java'    },
];

function load() {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { apps: data.apps || DEFAULT_APPS, links: data.links || [] };
  } catch {
    return { apps: DEFAULT_APPS, links: [] };
  }
}
function save(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

// Lista de apps con su actividad y versiones.
router.get('/', async (req, res) => {
  if (!github.USER()) return res.status(500).json({ error: 'Falta GITHUB_USER en el .env' });
  const { apps, links } = load();
  const result = await Promise.all(apps.map(async (app) => {
    try {
      const info = await github.repoInfo(app.repo);
      return { ...app, ...info, links: links.filter((l) => l.repo === app.repo).length };
    } catch (err) {
      return {
        ...app, error: err.status === 404
          ? 'No encontrado: revisa el nombre del repo o los permisos del token'
          : 'No se pudo consultar GitHub',
        commits: [], versiones: [], links: 0,
      };
    }
  }));
  res.json({ apps: result, tokenConfigurado: !!process.env.GITHUB_TOKEN });
});

router.post('/refrescar', (req, res) => {
  github.clearCache();
  res.json({ ok: true });
});

// Agregar / quitar apps del panel.
router.post('/', (req, res) => {
  const { repo, nombre, tipo } = req.body || {};
  if (!REPO_RE.test(repo || '')) return res.status(400).json({ error: 'Nombre de repo inválido' });
  const data = load();
  if (data.apps.some((a) => a.repo.toLowerCase() === repo.toLowerCase())) {
    return res.status(409).json({ error: 'Ese repo ya está en Mis Apps' });
  }
  const app = { repo, nombre: (nombre || repo).trim().slice(0, 60), tipo: tipo || 'otro' };
  data.apps.push(app);
  save(data);
  res.status(201).json(app);
});

router.delete('/:repo', (req, res) => {
  const data = load();
  data.apps = data.apps.filter((a) => a.repo !== req.params.repo);
  save(data);
  res.json({ ok: true });
});

// Link de descarga de un solo uso (5 min) para el dueño del panel.
// Un <a href> no puede mandar el header Authorization, así que firmamos la descarga.
router.post('/descarga', (req, res) => {
  const { repo, assetId } = req.body || {};
  const { apps } = load();
  if (!apps.some((a) => a.repo === repo)) return res.status(404).json({ error: 'App no encontrada' });
  const t = jwt.sign({ repo, assetId: String(assetId) }, process.env.JWT_SECRET, { expiresIn: '5m', audience: 'apps-dl' });
  res.json({ url: `/api/publico/dl/${t}` });
});

// ── Links para clientes ─────────────────────────────────────────────
router.get('/links', (req, res) => res.json(load().links));

router.post('/links', (req, res) => {
  const { repo, cliente } = req.body || {};
  const data = load();
  if (!data.apps.some((a) => a.repo === repo)) return res.status(404).json({ error: 'App no encontrada' });
  if (!cliente?.trim()) return res.status(400).json({ error: 'Escribe el nombre del cliente' });
  const link = {
    token: crypto.randomBytes(12).toString('base64url'),
    repo,
    cliente: cliente.trim().slice(0, 80),
    activo: true,
    creado: new Date().toISOString(),
    descargas: 0,
  };
  data.links.unshift(link);
  save(data);
  res.status(201).json(link);
});

router.patch('/links/:token', (req, res) => {
  const data = load();
  const link = data.links.find((l) => l.token === req.params.token);
  if (!link) return res.status(404).json({ error: 'Link no encontrado' });
  if (typeof req.body?.activo === 'boolean') link.activo = req.body.activo;
  save(data);
  res.json(link);
});

router.delete('/links/:token', (req, res) => {
  const data = load();
  data.links = data.links.filter((l) => l.token !== req.params.token);
  save(data);
  res.json({ ok: true });
});

module.exports = router;
module.exports.load = load;
module.exports.save = save;
