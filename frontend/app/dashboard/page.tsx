'use client';

import { useEffect, useRef, useState } from 'react';
import { api, type Pm2Process, type SystemMetrics, type MetricsPoint, type ProcessEntry, type DiskEntry } from '@/lib/api';
import { useStatus } from '@/components/StatusContext';
import { useToast } from '@/components/Toast';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { FiCpu, FiLayers, FiHardDrive, FiClock } from 'react-icons/fi';
import { ChartTooltip, chartAxis } from '@/components/ChartKit';

function timeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `hace ${diff}s`;
  if (diff < 3600) return `hace ${Math.floor(diff / 60)}m`;
  return `hace ${Math.floor(diff / 3600)}h`;
}

function sslColor(d: number) { return d < 14 ? 'crit' : d < 30 ? 'warn' : ''; }
function latColor(ms: number) { return ms > 2000 ? 'crit' : ms > 800 ? 'warn' : ''; }
function pctColor(p: number)  { return p > 85 ? 'crit' : p > 65 ? 'warn' : ''; }
function fmtMB(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
}

function ResourceCard({ icon, label, pct, detail }: { icon: React.ReactNode; label: string; pct: number | null; detail: string }) {
  const nivel = pct == null ? '' : pct > 85 ? 'crit' : pct > 65 ? 'warn' : 'ok';
  return (
    <div className={`res-card ${nivel}`}>
      <div className="res-head">
        <span className="res-ico">{icon}</span>
        <span className="res-label">{label}</span>
        <span className="res-pct">{pct == null ? '—' : `${pct}%`}</span>
      </div>
      <div className="res-bar"><span style={{ width: `${Math.min(100, pct ?? 0)}%` }} /></div>
      <div className="res-detail">{detail}</div>
    </div>
  );
}

function fmtUptime(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function DashboardPage() {
  const { sites, alerts, connected } = useStatus();
  const { toast } = useToast();
  const [pm2, setPm2]           = useState<Pm2Process[]>([]);
  const [metrics, setMetrics]   = useState<SystemMetrics | null>(null);
  const [checking, setChecking] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const [restarting, setRestarting] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateOutput, setUpdateOutput] = useState('');
  const [metricsHistory, setMetricsHistory] = useState<MetricsPoint[]>([]);
  const historyRef = useRef<MetricsPoint[]>([]);
  const [processes, setProcesses] = useState<ProcessEntry[] | null>(null);
  const [loadingProcs, setLoadingProcs] = useState(false);
  const [diskBreakdown, setDiskBreakdown] = useState<{ dir: string; entries: DiskEntry[] } | null>(null);
  const [loadingDisk, setLoadingDisk] = useState(false);

  useEffect(() => {
    api.pm2().catch(() => []).then(setPm2);

    // Seed history from server, then keep live
    api.systemMetricsHistory().then((pts) => {
      historyRef.current = pts;
      setMetricsHistory([...pts]);
    }).catch(() => {});

    api.systemMetrics().then(setMetrics).catch(() => {});

    const interval = setInterval(async () => {
      const m = await api.systemMetrics().catch(() => null);
      if (!m) return;
      setMetrics(m);
      const point: MetricsPoint = {
        timestamp: new Date().toISOString(),
        cpu:  m.cpu.pct,
        ram:  m.ram.pct,
        disk: m.disk ? m.disk.pct : null,
      };
      historyRef.current = [...historyRef.current.slice(-59), point];
      setMetricsHistory([...historyRef.current]);
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  async function handleForceCheck() {
    setChecking(true);
    try { await api.forceCheck(); }
    finally { setChecking(false); }
  }

  async function handlePm2Restart(name: string) {
    setRestarting(name);
    try {
      await api.pm2Restart(name);
      toast(`${name} reiniciado`);
      setPm2(await api.pm2());
    } catch { toast('Error al reiniciar', 'error'); }
    finally { setRestarting(null); }
  }

  async function handleResolve(id: string) {
    setResolving(id);
    try {
      await api.resolverAlerta(id);
      toast('Alerta resuelta');
    } catch { toast('Error al resolver', 'error'); }
    finally { setResolving(null); }
  }

  async function handleLoadProcesses() {
    setLoadingProcs(true);
    try { setProcesses(await api.systemProcesses()); }
    catch { toast('Error al cargar procesos', 'error'); }
    finally { setLoadingProcs(false); }
  }

  async function handleLoadDisk() {
    setLoadingDisk(true);
    try { setDiskBreakdown(await api.systemDiskBreakdown()); }
    catch { toast('Error al cargar disco', 'error'); }
    finally { setLoadingDisk(false); }
  }

  async function handleVpsUpdate() {
    setUpdating(true);
    setUpdateOutput('Iniciando actualización...\n');
    try {
      const res = await api.systemUpdate();
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setUpdateOutput((p) => p + decoder.decode(value));
      }
      toast('VPS actualizado correctamente');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Error al actualizar', 'error');
    } finally {
      setUpdating(false);
    }
  }

  const activeAlerts = alerts.filter((a) => !a.resuelta);
  const loading      = sites.length === 0 && !connected;

  return (
    <>
      {/* ── Estado ── */}
      <div className="sec-marker reveal in">
        <span className="num">// 001</span>
        <span className="ttl">Estado de tus sitios</span>
        <span className="meta">
          {loading ? 'conectando...' : `${sites.filter((s) => s.online).length}/${sites.length} online`}
          {connected && <span style={{ color: 'var(--up)', marginLeft: 8 }}>● live</span>}
        </span>
        <button className="btn-check-now" onClick={handleForceCheck} disabled={checking}>
          {checking ? 'Checking...' : 'Check ahora →'}
        </button>
      </div>

      {loading ? (
        <div className="sites-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="site-card">
              <div className="skeleton" style={{ height: 24, width: '60%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 80 }} />
              <div className="skeleton" style={{ height: 14, width: '40%' }} />
            </div>
          ))}
        </div>
      ) : (
        <div
          className="sites-grid reveal in"
          style={{ '--cols': sites.length === 4 ? 2 : Math.min(sites.length, 3) } as React.CSSProperties}
        >
          {sites.map((site, idx) => {
            const gridCols = sites.length === 4 ? 2 : Math.min(sites.length, 3);
            const isLastInRow = (idx + 1) % gridCols === 0 || idx === sites.length - 1;
            return (
            <div key={site.id} className="site-card" style={{ borderRight: isLastInRow ? 0 : undefined }}>
              <div className="site-card-head">
                <div>
                  <div className="site-card-name">{site.nombre}</div>
                  <div className="site-card-url">{site.url.replace('https://', '')}</div>
                </div>
                <span className={`status-pill ${site.online ? 'up' : 'down'}`}>
                  <span className="status-pill-dot" />
                  {site.online ? 'Online' : 'Down'}
                </span>
              </div>
              <div className="site-metrics">
                <div className="site-metric">
                  <div className="site-metric-label">Latencia</div>
                  <div className={`site-metric-value ${latColor(site.latencia)}`}>{site.latencia}ms</div>
                </div>
                <div className="site-metric">
                  <div className="site-metric-label">HTTP</div>
                  <div className={`site-metric-value ${site.status >= 400 ? 'crit' : ''}`}>{site.status || '—'}</div>
                </div>
                <div className="site-metric">
                  <div className="site-metric-label">SSL días</div>
                  <div className={`site-metric-value ${site.ssl ? sslColor(site.ssl.diasRestantes) : 'crit'}`}>
                    {site.ssl ? `${site.ssl.diasRestantes}d` : '—'}
                  </div>
                </div>
                <div className="site-metric">
                  <div className="site-metric-label">IP</div>
                  <div className="site-metric-value" style={{ fontSize: 13 }}>{site.ip || '—'}</div>
                </div>
              </div>
              <div className="site-card-footer">Actualizado {timeAgo(site.timestamp)}</div>
            </div>
            );
          })}
        </div>
      )}

      {/* ── Alertas ── */}
      <div className="sec-marker reveal in d2">
        <span className="num">// 002</span>
        <span className="ttl">Alertas activas</span>
        <span className="meta">{activeAlerts.length} sin resolver</span>
      </div>

      {activeAlerts.length === 0 ? (
        <p className="empty-state">— Sin alertas activas</p>
      ) : (
        <div className="alert-list reveal in d2">
          <div className="alert-row alert-row-head">
            <span>Severidad</span><span>Mensaje</span><span>Tipo</span>
            <span className="alert-time">Hace</span><span />
          </div>
          {activeAlerts.map((alert) => (
            <div key={alert.id} className="alert-row">
              <span>
                <span className={`alert-badge ${alert.severidad}`}>
                  <span className="alert-badge-dot" />{alert.severidad}
                </span>
              </span>
              <span>{alert.mensaje}</span>
              <span style={{ textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em', color: 'var(--muted)' }}>{alert.tipo}</span>
              <span className="alert-time" style={{ color: 'var(--muted)', fontSize: 11 }}>{timeAgo(alert.timestamp)}</span>
              <span>
                <button className="btn-resolve" onClick={() => handleResolve(alert.id)} disabled={resolving === alert.id}>
                  {resolving === alert.id ? '...' : '✓'}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {/* ── PM2 ── */}
      {pm2.length > 0 && (
        <>
          <div className="sec-marker reveal in d2" style={{ marginTop: 48 }}>
            <span className="num">// 003</span>
            <span className="ttl">Procesos PM2</span>
            <span className="meta">{pm2.filter((p) => p.status === 'online').length}/{pm2.length} online</span>
          </div>
          <div className="pm2-list reveal in d2">
            <div className="pm2-row pm2-row-head">
              <span>Proceso</span><span>Estado</span><span>CPU</span><span>RAM</span><span>Reinicios</span><span />
            </div>
            {pm2.map((p) => (
              <div key={p.id} className="pm2-row">
                <span className="pm2-name">{p.name}</span>
                <span><span className={`pm2-status ${p.status}`}><span className="pm2-status-dot" />{p.status}</span></span>
                <span className={p.cpu > 80 ? 'hist-warn' : ''}>{p.cpu}%</span>
                <span>{(p.memory / 1024 / 1024).toFixed(1)}MB</span>
                <span className={p.restarts > 5 ? 'hist-warn' : ''}>{p.restarts}</span>
                <span>
                  <button className="btn-resolve" onClick={() => handlePm2Restart(p.name)} disabled={restarting === p.name}>
                    {restarting === p.name ? '...' : '↺'}
                  </button>
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── Métricas del sistema ── */}
      {metrics && (
        <>
          <div className="sec-marker reveal in d2" style={{ marginTop: 48 }}>
            <span className="num">// sys</span>
            <span className="ttl">Recursos del servidor</span>
            <span className="meta">
              {metrics.hostname}
              {(metrics as SystemMetrics & { source?: string }).source === 'ssh' && (
                <span style={{ color: 'var(--up)', marginLeft: 8, fontSize: 10 }}>● via SSH</span>
              )}
              {(metrics as SystemMetrics & { source?: string }).source === 'local' && (
                <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 10 }}>● local</span>
              )}
            </span>
          </div>
          <div className="res-grid reveal in d2">
            <ResourceCard icon={<FiCpu />} label="CPU" pct={metrics.cpu.pct}
              detail={`Carga ${metrics.cpu.load[0].toFixed(2)} · ${metrics.cpu.cores} núcleos`} />
            <ResourceCard icon={<FiLayers />} label="Memoria RAM" pct={metrics.ram.pct}
              detail={`${fmtMB(metrics.ram.used)} de ${fmtMB(metrics.ram.total)}`} />
            <ResourceCard icon={<FiHardDrive />} label="Disco" pct={metrics.disk ? metrics.disk.pct : null}
              detail={metrics.disk ? `${fmtMB(metrics.disk.used)} de ${fmtMB(metrics.disk.total)}` : 'Sin datos'} />
          </div>
          <div className="res-foot reveal in d2">
            <FiClock /> Servidor encendido hace {fmtUptime(metrics.uptime)} · se actualiza cada 10 s
          </div>
        </>
      )}

      {/* ── Tendencia CPU / RAM ── */}
      {metricsHistory.length > 1 && (
        <>
          <div className="sec-marker reveal in d2" style={{ marginTop: 32 }}>
            <span className="num">// trend</span>
            <span className="ttl">Tendencia de CPU y RAM</span>
            <span className="meta">{metricsHistory.length} lecturas · últimos {Math.round(metricsHistory.length * 10 / 60)}min</span>
          </div>
          <div className="chart-card reveal in d2" style={{ marginBottom: 56 }}>
            <div className="chart-legend">
              <span><i style={{ background: 'var(--signal)' }} /> CPU</span>
              <span><i style={{ background: '#4a9eff' }} /> RAM</span>
              {metricsHistory.some((p) => p.disk !== null) && <span><i style={{ background: 'var(--muted)' }} /> Disco</span>}
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={metricsHistory} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="gCpu" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--signal)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--signal)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gRam" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4a9eff" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#4a9eff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--rule)" strokeDasharray="0" vertical={false} />
                <XAxis dataKey="timestamp" {...chartAxis} minTickGap={40}
                  tickFormatter={(t) => new Date(t).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })} />
                <YAxis domain={[0, 100]} {...chartAxis} tickFormatter={(v) => `${v}%`} width={44} />
                <Tooltip cursor={{ stroke: 'var(--rule-2)', strokeWidth: 1 }}
                  content={<ChartTooltip unit="%" names={{ cpu: 'CPU', ram: 'RAM', disk: 'Disco' }}
                    labelFormat={(t) => new Date(t).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} />} />
                {metricsHistory.some((p) => p.disk !== null) && (
                  <Area type="monotone" dataKey="disk" name="disk" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }} />
                )}
                <Area type="monotone" dataKey="ram" name="ram" stroke="#4a9eff" strokeWidth={2} fill="url(#gRam)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} />
                <Area type="monotone" dataKey="cpu" name="cpu" stroke="var(--signal)" strokeWidth={2} fill="url(#gCpu)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* ── Top procesos ── */}
      <div className="sec-marker reveal in d3" style={{ marginTop: 48 }}>
        <span className="num">// proc</span>
        <span className="ttl">Procesos que más consumen</span>
        <span className="meta">CPU más altos</span>
        <button className="btn-check-now" onClick={handleLoadProcesses} disabled={loadingProcs} style={{ marginLeft: 'auto' }}>
          {loadingProcs ? 'Cargando...' : processes ? 'Refrescar →' : 'Cargar →'}
        </button>
      </div>

      {processes && (
        <div className="pm2-list reveal in d3">
          <div className="pm2-row pm2-row-head">
            <span>Usuario</span><span>PID</span><span>CPU%</span><span>MEM%</span><span>Estado</span><span style={{ flex: 3 }}>Proceso</span>
          </div>
          {processes.map((p, i) => (
            <div key={i} className="pm2-row">
              <span style={{ color: 'var(--muted)', fontSize: 11 }}>{p.user}</span>
              <span style={{ color: 'var(--muted)', fontSize: 11 }}>{p.pid}</span>
              <span className={p.cpu > 50 ? 'hist-crit' : p.cpu > 20 ? 'hist-warn' : ''}>{p.cpu.toFixed(1)}%</span>
              <span className={p.mem > 20 ? 'hist-warn' : ''}>{p.mem.toFixed(1)}%</span>
              <span style={{ fontSize: 10, color: p.stat.startsWith('S') ? 'var(--muted)' : p.stat.startsWith('R') ? 'var(--up)' : 'var(--warn)' }}>{p.stat}</span>
              <span style={{ flex: 3, fontSize: 11, fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.cmd}>
                {p.cmd.split('/').pop() || p.cmd}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* ── Disk breakdown ── */}
      <div className="sec-marker reveal in d3" style={{ marginTop: 48 }}>
        <span className="num">// disk</span>
        <span className="ttl">Disco por proyecto</span>
        <span className="meta">{diskBreakdown ? diskBreakdown.dir : '/var/www'}</span>
        <button className="btn-check-now" onClick={handleLoadDisk} disabled={loadingDisk} style={{ marginLeft: 'auto' }}>
          {loadingDisk ? 'Cargando...' : diskBreakdown ? 'Refrescar →' : 'Cargar →'}
        </button>
      </div>

      {diskBreakdown && (
        <div className="pm2-list reveal in d3" style={{ marginBottom: 8 }}>
          <div className="pm2-row pm2-row-head">
            <span>Proyecto</span><span>Tamaño</span><span style={{ flex: 3 }}>Ruta</span>
          </div>
          {diskBreakdown.entries.map((e, i) => (
            <div key={i} className="pm2-row">
              <span style={{ fontWeight: 600 }}>{e.name}</span>
              <span style={{ color: 'var(--signal)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{e.size}</span>
              <span style={{ flex: 3, fontSize: 11, color: 'var(--muted)' }}>{e.path}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── VPS Update ── */}
      <div className="sec-marker reveal in d3" style={{ marginTop: 48 }}>
        <span className="num">// sys</span>
        <span className="ttl">Sistema</span>
        <button
          className="btn-check-now"
          onClick={handleVpsUpdate}
          disabled={updating}
          style={{ marginLeft: 'auto' }}
        >
          {updating ? 'Actualizando...' : 'apt upgrade →'}
        </button>
      </div>

      {updateOutput && (
        <div className="deploy-terminal reveal in">
          <div className="deploy-terminal-bar">
            <span className="deploy-terminal-dot" />
            <span className="deploy-terminal-dot" />
            <span className="deploy-terminal-dot" />
            <span className="deploy-terminal-title">
              {updating ? '● apt update && apt upgrade -y' : '✓ Actualización completada'}
            </span>
          </div>
          <pre className="deploy-terminal-output" style={{ maxHeight: 320 }}>{updateOutput}</pre>
        </div>
      )}
    </>
  );
}
