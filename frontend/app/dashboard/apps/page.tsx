'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiDownload, FiRefreshCw, FiPlus, FiLink, FiLock, FiGitCommit, FiSearch, FiX,
  FiCopy, FiTrash2, FiPackage, FiUsers, FiTag, FiAlertTriangle, FiExternalLink, FiClock,
} from 'react-icons/fi';
import { FaGithub } from 'react-icons/fa6';
import { api, type MiApp, type AppTipo, type ClienteLink, type AppArchivo } from '@/lib/api';
import { TIPOS, tipoDe, tipoArchivo, tamano, hace, fechaLarga } from '@/lib/apps-ui';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/Confirm';

type Filtro = 'todas' | AppTipo;

export default function MisAppsPage() {
  const { toast } = useToast();
  const [apps, setApps] = useState<MiApp[]>([]);
  const [links, setLinks] = useState<ClienteLink[]>([]);
  const [tokenOk, setTokenOk] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [buscar, setBuscar] = useState('');
  const [abierta, setAbierta] = useState<string | null>(null);
  const [agregar, setAgregar] = useState(false);

  const cargar = useCallback(async () => {
    const [a, l] = await Promise.all([api.apps(), api.appLinks()]);
    setApps(a.apps);
    setTokenOk(a.tokenConfigurado);
    setLinks(l);
  }, []);

  useEffect(() => {
    cargar().catch((e) => toast(e instanceof Error ? e.message : 'Error al cargar', 'error')).finally(() => setLoading(false));
  }, [cargar, toast]);

  async function refrescar() {
    setRefrescando(true);
    try { await api.appsRefrescar(); await cargar(); toast('Actualizado desde GitHub'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Error', 'error'); }
    finally { setRefrescando(false); }
  }

  const stats = useMemo(() => {
    const semana = Date.now() - 7 * 86400_000;
    const versiones = apps.reduce((n, a) => n + a.versiones.length, 0);
    const recientes = apps.reduce((n, a) => n + a.versiones.filter((v) => new Date(v.fecha).getTime() > semana).length, 0);
    const descargas = links.reduce((n, l) => n + (l.descargas || 0), 0);
    return { versiones, recientes, descargas, activos: links.filter((l) => l.activo).length };
  }, [apps, links]);

  const visibles = apps
    .filter((a) => filtro === 'todas' || a.tipo === filtro)
    .filter((a) => !buscar || `${a.nombre} ${a.repo}`.toLowerCase().includes(buscar.toLowerCase()))
    .sort((a, b) => new Date(b.actualizado || 0).getTime() - new Date(a.actualizado || 0).getTime());

  const tiposPresentes = Array.from(new Set(apps.map((a) => a.tipo)));
  const appAbierta = apps.find((a) => a.repo === abierta) || null;

  return (
    <>
      <div className="sec-marker reveal in">
        <span className="num">// entregas</span>
        <span className="ttl">Mis Apps</span>
        <span className="meta">{apps.length} apps · {stats.recientes} versiones esta semana</span>
      </div>

      {!loading && !tokenOk && (
        <div className="apps-banner">
          <FiAlertTriangle />
          <div>
            <strong>Falta GITHUB_TOKEN en el .env.</strong> Sin él no se ven los repos privados ni se pueden descargar sus archivos.
          </div>
        </div>
      )}

      <div className="apps-stats">
        <Stat icon={<FiPackage />} valor={apps.length} label="Apps" />
        <Stat icon={<FiTag />} valor={stats.versiones} label="Versiones publicadas" />
        <Stat icon={<FiUsers />} valor={stats.activos} label="Links de clientes activos" />
        <Stat icon={<FiDownload />} valor={stats.descargas} label="Descargas de clientes" />
      </div>

      <div className="apps-toolbar">
        <div className="apps-chips">
          <button className={`apps-chip ${filtro === 'todas' ? 'on' : ''}`} onClick={() => setFiltro('todas')}>Todas</button>
          {tiposPresentes.map((t) => {
            const T = tipoDe(t);
            return (
              <button key={t} className={`apps-chip ${filtro === t ? 'on' : ''}`} onClick={() => setFiltro(t)}>
                <T.icon style={{ color: filtro === t ? undefined : T.color }} /> {T.label}
              </button>
            );
          })}
        </div>
        <div className="apps-head-actions">
          <label className="apps-search">
            <FiSearch />
            <input placeholder="Buscar app…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          </label>
          <button className="apps-btn ghost" onClick={refrescar} disabled={refrescando} title="Traer lo último de GitHub">
            <FiRefreshCw className={refrescando ? 'apps-spin' : ''} /> Refrescar
          </button>
          <button className="apps-btn" onClick={() => setAgregar(true)}><FiPlus /> Agregar app</button>
        </div>
      </div>

      {loading ? (
        <div className="apps-grid">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="apps-card">
              <div className="skeleton" style={{ height: 44, width: 44, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 16, width: '60%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 60, width: '100%' }} />
            </div>
          ))}
        </div>
      ) : visibles.length === 0 ? (
        <div className="apps-empty">
          <FiPackage size={28} />
          <div>{apps.length === 0 ? 'Todavía no hay apps. Agrega una con el botón “Agregar app”.' : 'Ninguna app coincide con el filtro.'}</div>
        </div>
      ) : (
        <div className="apps-grid">
          {visibles.map((app) => (
            <AppCard key={app.repo} app={app} links={links.filter((l) => l.repo === app.repo)} onOpen={() => setAbierta(app.repo)} />
          ))}
        </div>
      )}

      {appAbierta && (
        <AppDrawer
          app={appAbierta}
          links={links.filter((l) => l.repo === appAbierta.repo)}
          onClose={() => setAbierta(null)}
          onLinks={(fn) => setLinks((prev) => fn(prev))}
          onRemoved={() => { setApps((p) => p.filter((a) => a.repo !== appAbierta.repo)); setAbierta(null); }}
        />
      )}

      {agregar && <AgregarModal onClose={() => setAgregar(false)} onAdded={async () => { setAgregar(false); await cargar(); }} />}
    </>
  );
}

function Stat({ icon, valor, label }: { icon: React.ReactNode; valor: number; label: string }) {
  return (
    <div className="apps-stat">
      <span className="apps-stat-ico">{icon}</span>
      <span className="apps-stat-val">{valor}</span>
      <span className="apps-stat-lbl">{label}</span>
    </div>
  );
}

function AppIcon({ tipo, size = 44 }: { tipo: string; size?: number }) {
  const T = tipoDe(tipo);
  return (
    <span className="apps-icon" style={{ width: size, height: size, background: `${T.color}1f`, color: T.color }}>
      <T.icon size={size * 0.5} />
    </span>
  );
}

function useDescargar() {
  const { toast } = useToast();
  return async (repo: string, archivo: AppArchivo) => {
    try {
      const { url } = await api.appDescarga(repo, archivo.id);
      window.location.href = url;
      toast(`Descargando ${archivo.nombre}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo descargar', 'error');
    }
  };
}

function ArchivoBtn({ repo, archivo }: { repo: string; archivo: AppArchivo }) {
  const descargar = useDescargar();
  const T = tipoDe(tipoArchivo(archivo.nombre));
  return (
    <button className="apps-file" onClick={(e) => { e.stopPropagation(); descargar(repo, archivo); }} title={`Descargar ${archivo.nombre}`}>
      <T.icon className="apps-file-ico" style={{ color: T.color }} />
      <span className="apps-file-name">{archivo.nombre}</span>
      <span className="apps-file-size">{tamano(archivo.tamano)}</span>
      <FiDownload className="apps-file-dl" />
    </button>
  );
}

function AppCard({ app, links, onOpen }: { app: MiApp; links: ClienteLink[]; onOpen: () => void }) {
  const ultima = app.versiones.find((v) => v.archivos.length) || app.versiones[0];
  const T = tipoDe(app.tipo);
  const fresca = ultima && Date.now() - new Date(ultima.fecha).getTime() < 3 * 86400_000;
  return (
    <article className="apps-card" onClick={onOpen} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}>
      <header className="apps-card-head">
        <AppIcon tipo={app.tipo} />
        <div className="apps-card-title">
          <h3>{app.nombre}</h3>
          <span className="apps-card-sub">
            {app.repo} {app.privado && <FiLock title="Repo privado" />} · {T.label}
          </span>
        </div>
        <span className="apps-card-time"><FiClock /> {hace(app.actualizado)}</span>
      </header>

      {app.error ? (
        <div className="apps-card-error"><FiAlertTriangle /> {app.error}</div>
      ) : (
        <>
          <section className="apps-latest">
            <div className="apps-latest-head">
              <span className="apps-label">Última versión</span>
              {ultima && fresca && <span className="apps-pill new">Nueva</span>}
            </div>
            {ultima ? (
              <>
                <div className="apps-latest-name">{ultima.nombre} <span>· {hace(ultima.fecha)}</span></div>
                <div className="apps-files">
                  {ultima.archivos.slice(0, 2).map((f) => <ArchivoBtn key={f.id} repo={app.repo} archivo={f} />)}
                  {ultima.archivos.length === 0 && <div className="apps-muted">Esta versión no tiene archivos.</div>}
                </div>
              </>
            ) : (
              <div className="apps-muted">Sin versiones publicadas todavía.</div>
            )}
          </section>

          <section className="apps-commits">
            <span className="apps-label">Lo último que hiciste</span>
            <ul>
              {app.commits.slice(0, 3).map((c) => (
                <li key={c.sha}>
                  <FiGitCommit />
                  <span className="apps-commit-msg">{c.mensaje}</span>
                  <span className="apps-commit-time">{hace(c.fecha)}</span>
                </li>
              ))}
              {app.commits.length === 0 && <li className="apps-muted">Sin commits.</li>}
            </ul>
          </section>
        </>
      )}

      <footer className="apps-card-foot">
        <span><FiTag /> {app.versiones.length} versiones</span>
        <span><FiLink /> {links.filter((l) => l.activo).length} links</span>
        <span className="apps-card-more">Ver todo →</span>
      </footer>
    </article>
  );
}

function AppDrawer({ app, links, onClose, onLinks, onRemoved }: {
  app: MiApp;
  links: ClienteLink[];
  onClose: () => void;
  onLinks: (fn: (prev: ClienteLink[]) => ClienteLink[]) => void;
  onRemoved: () => void;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<'versiones' | 'actividad' | 'clientes'>('versiones');
  const [cliente, setCliente] = useState('');
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const urlDe = (t: string) => `${window.location.origin}/d/${t}`;

  async function copiar(t: string) {
    try { await navigator.clipboard.writeText(urlDe(t)); toast('Link copiado'); }
    catch { toast(urlDe(t)); }
  }

  async function crearLink(e: React.FormEvent) {
    e.preventDefault();
    setCreando(true);
    try {
      const l = await api.appLinkCrear(app.repo, cliente);
      onLinks((p) => [l, ...p]);
      setCliente('');
      copiar(l.token);
    } catch (err) { toast(err instanceof Error ? err.message : 'Error', 'error'); }
    finally { setCreando(false); }
  }

  async function toggle(l: ClienteLink) {
    const upd = await api.appLinkActivo(l.token, !l.activo);
    onLinks((p) => p.map((x) => (x.token === l.token ? upd : x)));
  }

  async function borrar(l: ClienteLink) {
    if (!await confirm({ title: 'Borrar link', message: `El link de ${l.cliente} dejará de funcionar.`, danger: true, confirmLabel: 'Borrar' })) return;
    await api.appLinkBorrar(l.token);
    onLinks((p) => p.filter((x) => x.token !== l.token));
  }

  async function quitar() {
    if (!await confirm({ title: 'Quitar de Mis Apps', message: `Se quita ${app.nombre} del panel. El repo en GitHub no se toca.`, danger: true, confirmLabel: 'Quitar' })) return;
    await api.appQuitar(app.repo);
    toast(`${app.nombre} quitada`);
    onRemoved();
  }

  return (
    <div className="apps-drawer-bg" onClick={onClose}>
      <aside className="apps-drawer" onClick={(e) => e.stopPropagation()} aria-label={app.nombre}>
        <header className="apps-drawer-head">
          <AppIcon tipo={app.tipo} size={52} />
          <div className="apps-card-title">
            <h2>{app.nombre}</h2>
            <span className="apps-card-sub">{app.repo} {app.privado && <FiLock />} · actualizado {hace(app.actualizado)}</span>
          </div>
          <button className="apps-x" onClick={onClose} aria-label="Cerrar"><FiX /></button>
        </header>
        {app.descripcion && <p className="apps-drawer-desc">{app.descripcion}</p>}
        <div className="apps-drawer-links">
          {app.url && <a href={app.url} target="_blank" rel="noreferrer"><FaGithub /> Abrir en GitHub <FiExternalLink /></a>}
          <button onClick={quitar}><FiTrash2 /> Quitar del panel</button>
        </div>

        <nav className="apps-tabs">
          <button className={tab === 'versiones' ? 'on' : ''} onClick={() => setTab('versiones')}><FiTag /> Versiones <b>{app.versiones.length}</b></button>
          <button className={tab === 'actividad' ? 'on' : ''} onClick={() => setTab('actividad')}><FiGitCommit /> Actividad</button>
          <button className={tab === 'clientes' ? 'on' : ''} onClick={() => setTab('clientes')}><FiUsers /> Clientes <b>{links.length}</b></button>
        </nav>

        <div className="apps-drawer-body">
          {tab === 'versiones' && (
            app.versiones.length === 0 ? (
              <div className="apps-empty small"><FiTag /> Aún no hay versiones. Aparecen aquí cada vez que el workflow publica un build.</div>
            ) : (
              <ol className="apps-timeline">
                {app.versiones.map((v, i) => (
                  <li key={v.id}>
                    <span className={`apps-dot ${i === 0 ? 'first' : ''}`} />
                    <div className="apps-ver-head">
                      <strong>{v.nombre}</strong>
                      {i === 0 && <span className="apps-pill">Última</span>}
                      {v.prerelease && <span className="apps-pill warn">Prueba</span>}
                      <span className="apps-ver-date">{fechaLarga(v.fecha)}</span>
                    </div>
                    {v.notas && <p className="apps-ver-notes">{v.notas.slice(0, 400)}</p>}
                    <div className="apps-files">
                      {v.archivos.map((f) => <ArchivoBtn key={f.id} repo={app.repo} archivo={f} />)}
                    </div>
                  </li>
                ))}
              </ol>
            )
          )}

          {tab === 'actividad' && (
            <ul className="apps-activity">
              {app.commits.map((c) => (
                <li key={c.sha}>
                  <a href={c.url} target="_blank" rel="noreferrer" className="apps-sha">{c.sha}</a>
                  <span className="apps-commit-msg">{c.mensaje}</span>
                  <span className="apps-commit-time">{hace(c.fecha)}</span>
                </li>
              ))}
              {app.commits.length === 0 && <li className="apps-muted">Sin commits.</li>}
            </ul>
          )}

          {tab === 'clientes' && (
            <>
              <form className="apps-newlink" onSubmit={crearLink}>
                <input placeholder="Nombre del cliente (ej. Finca La Esperanza)" value={cliente}
                  onChange={(e) => setCliente(e.target.value)} maxLength={80} required />
                <button className="apps-btn" disabled={creando || !cliente.trim()}><FiLink /> Crear link</button>
              </form>
              <p className="apps-hint">El cliente abre el link y descarga siempre la <b>última versión</b>, sin entrar a tu panel. Puedes pausarlo cuando quieras.</p>
              <ul className="apps-linklist">
                {links.map((l) => (
                  <li key={l.token} className={l.activo ? '' : 'off'}>
                    <div className="apps-link-main">
                      <strong>{l.cliente}</strong>
                      <span>{l.descargas || 0} descargas{l.ultimaDescarga ? ` · última ${hace(l.ultimaDescarga)}` : ''} · creado {hace(l.creado)}</span>
                    </div>
                    <div className="apps-link-actions">
                      <button title="Copiar link" onClick={() => copiar(l.token)} disabled={!l.activo}><FiCopy /></button>
                      <button className={`apps-switch ${l.activo ? 'on' : ''}`} onClick={() => toggle(l)} title={l.activo ? 'Pausar' : 'Activar'}>
                        <span />
                      </button>
                      <button title="Borrar" onClick={() => borrar(l)}><FiTrash2 /></button>
                    </div>
                  </li>
                ))}
                {links.length === 0 && <li className="apps-muted">Todavía no has compartido esta app con ningún cliente.</li>}
              </ul>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function AgregarModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const { toast } = useToast();
  const [repo, setRepo] = useState('');
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<AppTipo>('android');
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try { await api.appAgregar(repo.trim(), nombre.trim() || repo.trim(), tipo); toast('App agregada'); onAdded(); }
    catch (err) { toast(err instanceof Error ? err.message : 'Error', 'error'); }
    finally { setGuardando(false); }
  }

  return (
    <div className="apps-drawer-bg center" onClick={onClose}>
      <form className="apps-modal" onClick={(e) => e.stopPropagation()} onSubmit={guardar}>
        <header><h2>Agregar app</h2><button type="button" className="apps-x" onClick={onClose}><FiX /></button></header>
        <label>Repo en GitHub<input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="ej. MiHato" required /></label>
        <label>Nombre para mostrar<input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="ej. GanaderiaBH" /></label>
        <span className="apps-label">Tipo</span>
        <div className="apps-chips">
          {(Object.keys(TIPOS) as AppTipo[]).map((t) => {
            const T = TIPOS[t];
            return (
              <button type="button" key={t} className={`apps-chip ${tipo === t ? 'on' : ''}`} onClick={() => setTipo(t)}>
                <T.icon style={{ color: tipo === t ? undefined : T.color }} /> {T.label}
              </button>
            );
          })}
        </div>
        <button className="apps-btn wide" disabled={guardando || !repo.trim()}><FiPlus /> Agregar</button>
      </form>
    </div>
  );
}
