import type { IconType } from 'react-icons';
import {
  FiActivity, FiPackage, FiBarChart2, FiBell, FiUsers, FiShield, FiZap, FiUploadCloud,
  FiCode, FiServer, FiTerminal, FiKey, FiGlobe, FiArchive, FiEdit3, FiLink, FiSettings,
  FiMonitor, FiTool, FiSliders,
} from 'react-icons/fi';

export type NavItem = { href: string; label: string; icon: IconType; desc: string };
export type NavGroup = { label: string; icon: IconType; items: NavItem[] };

export const NAV_TOP: NavItem[] = [
  { href: '/dashboard',      label: 'Estado',   icon: FiActivity, desc: 'Tus sitios, alertas y recursos del servidor en tiempo real' },
  { href: '/dashboard/apps', label: 'Mis Apps', icon: FiPackage,  desc: 'Versiones, descargas y links para tus clientes' },
];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Monitor',
    icon: FiMonitor,
    items: [
      { href: '/dashboard/historial',  label: 'Historial',  icon: FiBarChart2, desc: 'Latencia y uptime de cada sitio' },
      { href: '/dashboard/alertas',    label: 'Alertas',    icon: FiBell,      desc: 'Caídas, latencia alta y certificados por vencer' },
      { href: '/dashboard/visitantes', label: 'Visitantes', icon: FiUsers,     desc: 'Tráfico de hoy según los logs de Nginx' },
      { href: '/dashboard/seguridad',  label: 'Seguridad',  icon: FiShield,    desc: 'IPs bloqueadas y headers de seguridad de tus sitios' },
      { href: '/dashboard/puertos',    label: 'Puertos',    icon: FiZap,       desc: 'Estado y latencia de los puertos del servidor' },
    ],
  },
  {
    label: 'DevOps',
    icon: FiTool,
    items: [
      { href: '/dashboard/deploys',    label: 'Deploys',      icon: FiUploadCloud, desc: 'Despliega tus sitios con un clic y mira tus últimos commits' },
      { href: '/dashboard/snippets',   label: 'Snippets',     icon: FiCode,        desc: 'Comandos guardados para ejecutar al instante' },
      { href: '/dashboard/servidores', label: 'Servidores',   icon: FiServer,      desc: 'Métricas y procesos PM2 de cada VPS' },
      { href: '/dashboard/terminal',   label: 'Terminal SSH', icon: FiTerminal,    desc: 'Consola SSH directo desde el navegador' },
      { href: '/dashboard/envfiles',   label: 'Env Editor',   icon: FiKey,         desc: 'Variables de entorno de cada proyecto' },
      { href: '/dashboard/nginx',      label: 'Nginx',        icon: FiGlobe,       desc: 'Configuración de los sitios en Nginx' },
      { href: '/dashboard/backups',    label: 'Backups',      icon: FiArchive,     desc: 'Copias de seguridad de bases de datos y archivos' },
    ],
  },
  {
    label: 'Config',
    icon: FiSliders,
    items: [
      { href: '/dashboard/notas',   label: 'Notas',   icon: FiEdit3,    desc: 'Tus notas en Markdown' },
      { href: '/dashboard/sitios',  label: 'Sitios',  icon: FiLink,     desc: 'Los sitios que vigila el monitor' },
      { href: '/dashboard/ajustes', label: 'Ajustes', icon: FiSettings, desc: 'Contraseña, 2FA, webhook y notificaciones' },
    ],
  },
];

export function pageFor(pathname: string | null): NavItem | null {
  if (!pathname) return null;
  const all = [...NAV_TOP, ...NAV_GROUPS.flatMap((g) => g.items)];
  return all.find((i) => i.href === pathname)
    ?? all.filter((i) => i.href !== '/dashboard' && pathname.startsWith(i.href)).sort((a, b) => b.href.length - a.href.length)[0]
    ?? null;
}
