import type { IconType } from 'react-icons';
import { FaAndroid, FaWindows, FaJava, FaGamepad, FaGlobe, FaCube } from 'react-icons/fa6';
import type { AppTipo } from './api';

export const TIPOS: Record<AppTipo, { label: string; icon: IconType; color: string }> = {
  android: { label: 'Android', icon: FaAndroid, color: '#3ddc84' },
  windows: { label: 'Windows', icon: FaWindows, color: '#0078d4' },
  java:    { label: 'Java',    icon: FaJava,    color: '#e76f00' },
  juego:   { label: 'Juego',   icon: FaGamepad, color: '#8b5cf6' },
  web:     { label: 'Web',     icon: FaGlobe,   color: '#0ea5e9' },
  otro:    { label: 'App',     icon: FaCube,    color: '#8a8478' },
};

export function tipoDe(t?: string) {
  return TIPOS[(t as AppTipo)] ?? TIPOS.otro;
}

// Ícono según la extensión del archivo (un juego puede traer .apk y .zip).
export function tipoArchivo(nombre: string): AppTipo {
  const n = nombre.toLowerCase();
  if (n.endsWith('.apk') || n.endsWith('.aab')) return 'android';
  if (n.endsWith('.exe') || n.endsWith('.msi')) return 'windows';
  if (n.endsWith('.jar')) return 'java';
  return 'otro';
}

export function tamano(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function hace(fecha?: string) {
  if (!fecha) return '—';
  const s = Math.round((Date.now() - new Date(fecha).getTime()) / 1000);
  if (s < 60) return 'hace un momento';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return 'ayer';
  if (d < 30) return `hace ${d} días`;
  return new Date(fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fechaLarga(fecha?: string) {
  if (!fecha) return '';
  return new Date(fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}
