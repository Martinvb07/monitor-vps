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
import { NAV_TOP, NAV_GROUPS, pageFor } from '@/lib/nav';
import { FiLogOut, FiMenu, FiX, FiSun, FiMoon, FiChevronDown } from 'react-icons/fi';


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

  const page = pageFor(pathname);

  return (
    <ToastProvider>
    <ConfirmProvider>
    <StatusProvider>
    <>
      <nav className="nav">
        <div className="nav-inner">
          <Link href="/dashboard" className="nav-brand">
            <span className="nav-brand-mark">M</span>
            <span>MARTIN<span className="dot">.</span>HQ</span>
          </Link>
          <div className="nav-left">
            {NAV_TOP.map((item) => (
              <Link key={item.href} href={item.href}
                className={`nav-link ${page?.href === item.href ? 'is-active' : ''}`}>
                <item.icon /> {item.label}
              </Link>
            ))}
            {NAV_GROUPS.map((g) => (
              <NavDropdown
                key={g.label}
                group={g}
                badge={g.label === 'Monitor' ? alertCount : undefined}
              />
            ))}
          </div>
          <div className="nav-right">
            <span className="nav-refresh" title="Próxima revisión de tus sitios">
              <span className="nav-refresh-dot" />
              {lastCheck} · <span style={{ color: countdown <= 5 ? 'var(--signal)' : 'inherit' }}>{countdown}s</span>
            </span>
            <button className="nav-icon-btn" type="button" aria-label="Cambiar tema" onClick={() => setDark((d) => !d)}>
              {dark ? <FiSun /> : <FiMoon />}
            </button>
            <button className="nav-icon-btn" type="button" aria-label="Salir" title="Cerrar sesión"
              onClick={() => { clearToken(); router.push('/login'); }}>
              <FiLogOut />
            </button>
          </div>
          <button className="nav-hamburger" type="button" aria-label="Menú" onClick={() => setMobileOpen((o) => !o)}>
            {mobileOpen ? <FiX /> : <FiMenu />}
          </button>
        </div>
      </nav>
      {mobileOpen && (
        <div className="mobile-nav">
          {NAV_TOP.map((item) => (
            <Link key={item.href} href={item.href}
              className={`mobile-nav-link ${page?.href === item.href ? 'is-active' : ''}`}
              onClick={() => setMobileOpen(false)}>
              <item.icon /> {item.label}
            </Link>
          ))}
          {NAV_GROUPS.map((g) => {
            const isOpen = openGroups.includes(g.label);
            const hasActive = g.items.some(i => pathname === i.href);
            return (
              <div key={g.label} className="mobile-nav-group">
                <button
                  className={`mobile-nav-group-btn ${hasActive ? 'has-active' : ''}`}
                  onClick={() => setOpenGroups(prev =>
                    prev.includes(g.label) ? prev.filter(x => x !== g.label) : [...prev, g.label]
                  )}
                >
                  <g.icon />
                  <span>{g.label}</span>
                  {g.label === 'Monitor' && alertCount > 0 && (
                    <span className="mobile-nav-badge">{alertCount}</span>
                  )}
                  <FiChevronDown className={`mobile-nav-chevron ${isOpen ? 'is-open' : ''}`} />
                </button>
                {isOpen && g.items.map((item) => (
                  <Link key={item.href} href={item.href}
                    className={`mobile-nav-link mobile-nav-sub ${pathname === item.href ? 'is-active' : ''}`}
                    onClick={() => setMobileOpen(false)}>
                    <item.icon /> {item.label}
                  </Link>
                ))}
              </div>
            );
          })}
          <div className="mobile-nav-footer">
            <button className="mobile-nav-logout" onClick={() => { clearToken(); router.push('/login'); }}>
              <FiLogOut /> Cerrar sesión
            </button>
            <button className="nav-icon-btn" type="button" aria-label="Cambiar tema" onClick={() => setDark(d => !d)}>
              {dark ? <FiSun /> : <FiMoon />}
            </button>
          </div>
        </div>
      )}
      <SslBanner />
      <main className="shell page">
        {page && (
          <header className="page-hero">
            <span className="page-hero-icon"><page.icon /></span>
            <div>
              <h1>{page.label}</h1>
              <p>{page.desc}</p>
            </div>
          </header>
        )}
        {children}
      </main>
    </>
    </StatusProvider>
    </ConfirmProvider>
    </ToastProvider>
  );
}
