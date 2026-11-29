'use client';

import { useEffect, useState } from 'react';
import { FiDownload, FiAlertTriangle, FiShield, FiCalendar } from 'react-icons/fi';
import { tipoDe, tipoArchivo, tamano, fechaLarga } from '@/lib/apps-ui';

type Info = {
  app: string;
  tipo: string;
  cliente: string;
  version: null | {
    nombre: string;
    fecha: string;
    notas: string;
    archivos: { id: number; nombre: string; tamano: number }[];
  };
};

const AYUDA: Record<string, string> = {
  android: 'En Android: abre el archivo .apk descargado. Si el teléfono lo pide, permite “Instalar apps desconocidas” para tu navegador.',
  windows: 'En Windows: abre el instalador. Si aparece “Windows protegió tu PC”, toca “Más información” y luego “Ejecutar de todas formas”.',
  java: 'Necesitas Java instalado. Abre el archivo .jar con doble clic.',
};

export default function DescargaClientePage({ params }: { params: { token: string } }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/publico/${encodeURIComponent(params.token)}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'Este link no está disponible');
        setInfo(body);
      })
      .catch((e) => setError(e.message));
  }, [params.token]);

  const T = tipoDe(info?.tipo);

  return (
    <main className="dl-page">
      <div className="dl-card">
        {error ? (
          <div className="dl-error">
            <FiAlertTriangle size={28} />
            <h1>Link no disponible</h1>
            <p>{error}. Pídele un link nuevo a quien te lo compartió.</p>
          </div>
        ) : !info ? (
          <div className="dl-loading">
            <div className="skeleton" style={{ width: 72, height: 72, margin: '0 auto 20px' }} />
            <div className="skeleton" style={{ width: '60%', height: 22, margin: '0 auto 10px' }} />
            <div className="skeleton" style={{ width: '40%', height: 14, margin: '0 auto' }} />
          </div>
        ) : (
          <>
            <span className="dl-icon" style={{ background: `${T.color}1f`, color: T.color }}>
              <T.icon size={36} />
            </span>
            <p className="dl-hello">Hola, {info.cliente}</p>
            <h1 className="dl-title">{info.app}</h1>
            {info.version ? (
              <>
                <p className="dl-meta">
                  <span>{info.version.nombre}</span>
                  <span><FiCalendar /> {fechaLarga(info.version.fecha)}</span>
                </p>
                <div className="dl-files">
                  {info.version.archivos.map((f) => {
                    const FT = tipoDe(tipoArchivo(f.nombre));
                    return (
                      <a key={f.id} className="dl-btn"
                        href={`/api/publico/${encodeURIComponent(params.token)}/descargar/${f.id}`}>
                        <FT.icon size={20} />
                        <span className="dl-btn-txt">
                          <strong>Descargar {FT.label !== 'App' ? `para ${FT.label}` : ''}</strong>
                          <small>{f.nombre} · {tamano(f.tamano)}</small>
                        </span>
                        <FiDownload size={18} />
                      </a>
                    );
                  })}
                </div>
                {info.version.notas && (
                  <details className="dl-notes">
                    <summary>Novedades de esta versión</summary>
                    <p>{info.version.notas}</p>
                  </details>
                )}
                {AYUDA[info.tipo] && <p className="dl-help">{AYUDA[info.tipo]}</p>}
              </>
            ) : (
              <p className="dl-help">Todavía no hay una versión lista para descargar. Vuelve a abrir este link más tarde.</p>
            )}
          </>
        )}
      </div>
      <footer className="dl-foot"><FiShield /> Entregado por MARTIN<span className="dot">.</span>HQ</footer>
    </main>
  );
}
