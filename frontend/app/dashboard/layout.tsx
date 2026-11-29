'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { isAuthenticated, clearToken } from '@/lib/auth';
import SslBanner from '@/components/SslBanner';
import NavDropdown from '@/components/NavDropdown';
import { ToastProvider } from '@/components/Toast';
import { StatusProvider, useStatus } from '@/components/StatusContext';
import { ConfirmProvider } from '@/components/Confirm';

const NAV_GROUPS = [
  {
    label: 'Monitor',
    items: [
      { href: '/dashboard/historial',  label: 'Historial' },
      { href: '/dashboard/alertas',    label: 'Alertas' },
      { href: '/dashboard/visitantes', label: 'Visitantes' },
      { href: '/dashboard/seguridad',  label: 'Seguridad' },
      { href: '/dashboard/puertos',    label: 'Puertos' },
    ],
  },
  {
    label: 'DevOps',
    items: [
      { href: '/dashboard/deploys',    label: 'Deploys' },
      { href: '/dashboard/snippets',   label: 'Snippets' },
      { href: '/dashboard/servidores', label: 'Servidores' },
      { href: '/dashboard/logs',       label: 'Logs' },
      { href: '/dashboard/terminal',   label: 'Terminal SSH' },
      { href: '/dashboard/envfiles',   label: 'Env Editor' },
      { href: '/dashboard/nginx',      label: 'Nginx' },
      { href: '/dashboard/backups',    label: 'Backups' },
    ],
  },
  {
    label: 'Config',
    items: [
      { href: '/dashboard/notas',   label: 'Notas' },
      { href: '/dashboard/sitios',  label: 'Sitios' },
      { href: '/dashboard/ajustes', label: 'Ajustes' },
    ],
  },
];

const INTERVAL = 30;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname  = usePathname();
  const router    = useRouter();
  const [dark, setDark]           = useState(false);
  const [hydrated, setHydrated]   = useState(false);
  const [countdown, setCountdown] = useState(INTERVAL);
  const [lastCheck, setLastCheck] = useState('—');
  const [downSites, setDownSites]     = useState<string[]>([]);
  const [alertCount, setAlertCount]   = useState(0);
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [openGroups, setOpenGroups]   = useState<string[]>([]);

  const { alerts: wsAlerts, sites: wsSites, connected: wsConnected, lastUpdate: wsLastUpdate } = useStatus();

  // Sincronizar alertas y notificaciones desde WebSocket (sin polling)
  useEffect(() => {
    if (!hydrated || wsAlerts.length === 0 && wsSites.length === 0) return;
    setAlertCount(wsAlerts.filter((a) => !a.resuelta).length);
    const down = wsSites.filter((s) => !s.online).map((s) => s.nombre);
    if (down.length > 0 && Notification.permission === 'granted') {
      down.forEach((nombre) => {
        if (!downSites.includes(nombre)) {
          new Notification('⚠ Sitio caído — MartinHQ', { body: `${nombre} no responde`, icon: '/icon.svg' });
        }
      });
    }
    setDownSites(down);
    if (wsLastUpdate !== '—') { setLastCheck(wsLastUpdate); setCountdown(INTERVAL); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wsAlerts, wsSites, wsLastUpdate, hydrated]);

  // Session timeout: revisar cada minuto si el JWT expiró
  useEffect(() => {
    const check = () => {
      if (!isAuthenticated()) { clearToken(); router.replace('/login?expired=1'); }
    };
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [router]);

  useEffect(() => {
    if (!isAuthenticated()) { router.replace('/login'); return; }
    setDark(localStorage.getItem('mhq_dark') === '1');
    setHydrated(true);
    // Registrar Service Worker y suscribirse a push si hay VAPID configurado
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      navigator.serviceWorker.register('/sw.js').then(async (reg) => {
        try {
          const { publicKey } = await fetch('/api/push/vapid-key').then((r) => r.json());
          if (!publicKey) return;
          const existing = await reg.pushManager.getSubscription();
          if (existing) return;
          if (Notification.permission === 'default') await Notification.requestPermission();
          if (Notification.permission !== 'granted') return;
          const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey,
          });
          const token = (await import('@/lib/auth')).getToken();
          await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(sub),
          });
        } catch {}
      }).catch(() => {});
    }
  }, [router]);

  // Countdown tick
  useEffect(() => {
    if (!hydrated) return;
    const tick = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : INTERVAL)), 1000);
    return () => clearInterval(tick);
  }, [hydrated]);

  // Favicon badge con contador de alertas
  useEffect(() => {
    if (!hydrated) return;
    const canvas = document.createElement('canvas');
    canvas.width = 32; canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.src = '/icon.svg';
    img.onload = () => {
      ctx.drawImage(img, 0, 0, 32, 32);
      if (alertCount > 0) {
        const r = 10;
        ctx.beginPath();
        ctx.arc(24, 8, r, 0, Math.PI * 2);
        ctx.fillStyle = '#e63319';
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(alertCount > 9 ? '9+' : String(alertCount), 24, 8);
      }
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      link.href = canvas.toDataURL();
    };
    img.onerror = () => {};
  }, [alertCount, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    document.body.classList.toggle('dark', dark);
    localStorage.setItem('mhq_dark', dark ? '1' : '0');
  }, [dark, hydrated]);

  return (
    <ToastProvider>
    <ConfirmProvider>
    <StatusProvider>
    <>
      <nav className="nav">
        <div className="nav-inner">
          <div className="nav-left">
            <Link href="/dashboard" className={`nav-link ${pathname === '/dashboard' ? 'is-active' : ''}`}>
              Estado
            </Link>
            <Link href="/dashboard/apps" className={`nav-link ${pathname?.startsWith('/dashboard/apps') ? 'is-active' : ''}`}>
              Mis Apps
            </Link>
            {NAV_GROUPS.map((g) => (
              <NavDropdown
                key={g.label}
                label={g.label}
                items={g.items}
                badge={g.label === 'Monitor' ? alertCount : undefined}
              />
            ))}
          </div>
          <Link href="/dashboard" className="nav-brand">MARTIN<span className="dot">.</span>HQ</Link>
          <button
            className="nav-hamburger"
            type="button"
            aria-label="Menú"
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? (
              <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 4l12 12M16 4L4 16" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 6h14M3 10h14M3 14h14" />
              </svg>
            )}
          </button>
          <div className="nav-right">
            <span className="nav-refresh">
              <span className="nav-refresh-dot" />
              {lastCheck} · <span style={{ color: countdown <= 5 ? 'var(--signal)' : 'inherit' }}>{countdown}s</span>
            </span>
            <button className="nav-theme" type="button" aria-label="Tema" onClick={() => setDark((d) => !d)}>
              <span className="nav-theme-ico nav-theme-sun" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                  <circle cx="8" cy="8" r="3" />
                  <path d="M8 1.5v1.6M8 12.9v1.6M14.5 8h-1.6M3.1 8H1.5M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1M12.6 12.6l-1.1-1.1M4.5 4.5L3.4 3.4" />
                </svg>
              </span>
              <span className="nav-theme-ico nav-theme-moon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="currentColor">
                  <path d="M13.2 9.8a5.4 5.4 0 0 1-7-7 .5.5 0 0 0-.7-.6 6.5 6.5 0 1 0 8.3 8.3.5.5 0 0 0-.6-.7Z" />
                </svg>
              </span>
            </button>
            <button className="nav-logout" onClick={() => { clearToken(); router.push('/login'); }}>
              Salir →
            </button>
          </div>
        </div>
      </nav>
      {mobileOpen && (
        <div className="mobile-nav">
          <Link href="/dashboard"
            className={`mobile-nav-link ${pathname === '/dashboard' ? 'is-active' : ''}`}
            onClick={() => setMobileOpen(false)}>
            Estado
          </Link>
          <Link href="/dashboard/apps"
            className={`mobile-nav-link ${pathname?.startsWith('/dashboard/apps') ? 'is-active' : ''}`}
            onClick={() => setMobileOpen(false)}>
            Mis Apps
          </Link>

          {NAV_GROUPS.map((g) => {
            const isOpen = openGroups.includes(g.label);
            const hasActive = g.items.some(i => pathname === i.href);
            return (
              <div key={g.label}>
                <button
                  className={`mobile-nav-group-btn ${hasActive ? 'has-active' : ''}`}
                  onClick={() => setOpenGroups(prev =>
                    prev.includes(g.label) ? prev.filter(x => x !== g.label) : [...prev, g.label]
                  )}
                >
                  <span>{g.label}</span>
                  {g.label === 'Monitor' && alertCount > 0 && (
                    <span className="mobile-nav-badge">{alertCount}</span>
                  )}
                  <span className="mobile-nav-chevron">{isOpen ? '↑' : '↓'}</span>
                </button>
                {isOpen && g.items.map((item) => (
                  <Link key={item.href} href={item.href}
                    className={`mobile-nav-link mobile-nav-sub ${pathname === item.href ? 'is-active' : ''}`}
                    onClick={() => setMobileOpen(false)}>
                    {item.label}
                  </Link>
                ))}
              </div>
            );
          })}

          <div className="mobile-nav-footer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button className="mobile-nav-logout" onClick={() => { clearToken(); router.push('/login'); }}>
                Cerrar sesión →
              </button>
              <button className="nav-theme" type="button" onClick={() => setDark(d => !d)} style={{ opacity: 0.6 }}>
                {dark ? '☀' : '☾'}
              </button>
            </div>
          </div>
        </div>
      )}
      <SslBanner />
      <main className="shell page">{children}</main>
    </>
    </StatusProvider>
    </ConfirmProvider>
    </ToastProvider>
  );
}
