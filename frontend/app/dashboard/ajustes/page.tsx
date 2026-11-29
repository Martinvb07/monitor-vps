'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/components/Toast';

type ToastFn = (msg: string, type?: 'success' | 'error' | 'warn' | 'info') => void;

export default function AjustesPage() {
  const { toast } = useToast();
  const [tfaEnabled, setTfaEnabled] = useState(false);
  const [loading, setLoading]       = useState(true);
  const [qrUrl, setQrUrl]           = useState('');
  const [secret, setSecret]         = useState('');
  const [token, setToken]           = useState('');
  const [step, setStep]             = useState<'idle' | 'setup' | 'confirm' | 'disable'>('idle');
  const [msg, setMsg]               = useState('');
  const [error, setError]           = useState('');

  // Cambio de contraseña
  const [pwCurrent, setPwCurrent]   = useState('');
  const [pwNew, setPwNew]           = useState('');
  const [pwConfirm, setPwConfirm]   = useState('');
  const [pwSaving, setPwSaving]     = useState(false);
  const [pwError, setPwError]       = useState('');

  useEffect(() => {
    api.tfa.status().then((d) => { setTfaEnabled(d.enabled); setLoading(false); });
  }, []);

  async function handleSetup() {
    setError('');
    try {
      const d = await api.tfa.setup();
      setQrUrl(d.qrUrl);
      setSecret(d.secret);
      setStep('confirm');
    } catch (e) { setError(e instanceof Error ? e.message : 'Error'); }
  }

  async function handleEnable() {
    setError('');
    try {
      await api.tfa.enable(token);
      setTfaEnabled(true);
      setStep('idle');
      setToken('');
      setMsg('✓ 2FA activado correctamente');
      toast('2FA activado correctamente');
    } catch (e) { setError(e instanceof Error ? e.message : 'Código incorrecto'); }
  }

  async function handleDisable() {
    setError('');
    try {
      await api.tfa.disable(token);
      setTfaEnabled(false);
      setStep('idle');
      setToken('');
      setMsg('✓ 2FA desactivado');
      toast('2FA desactivado', 'warn');
    } catch (e) { setError(e instanceof Error ? e.message : 'Código incorrecto'); }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError('');
    if (pwNew !== pwConfirm) { setPwError('Las contraseñas no coinciden'); return; }
    if (pwNew.length < 8)    { setPwError('Mínimo 8 caracteres'); return; }
    setPwSaving(true);
    try {
      await api.changePassword(pwCurrent, pwNew);
      setPwCurrent(''); setPwNew(''); setPwConfirm('');
      toast('Contraseña actualizada correctamente');
    } catch (e) {
      setPwError(e instanceof Error ? e.message : 'Error');
    } finally {
      setPwSaving(false);
    }
  }

  // Se calcula en el navegador después de montar para que coincida con el HTML del servidor.
  const [webhookUrl, setWebhookUrl] = useState('http://tu-vps:3000/webhook/deploy');
  useEffect(() => {
    setWebhookUrl(`${window.location.origin.replace('3001', '3000')}/webhook/deploy`);
  }, []);

  return (
    <>
      <div className="sec-marker reveal in">
        <span className="num">// ajustes</span>
        <span className="ttl">Configuración</span>
      </div>

      {/* 2FA */}
      <div className="settings-section reveal in">
        <div className="settings-section-title">// autenticación en dos pasos (2FA)</div>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">Estado</div>
              <div className="settings-value">
                {loading ? '—' : (
                  <span style={{ color: tfaEnabled ? 'var(--up)' : 'var(--muted)', fontWeight: 600 }}>
                    {tfaEnabled ? '● Activado' : '○ Desactivado'}
                  </span>
                )}
              </div>
            </div>
            {!loading && (
              <div>
                {!tfaEnabled && step === 'idle' && (
                  <button className="btn-deploy" onClick={handleSetup}>
                    <span>Activar 2FA</span><span>→</span>
                  </button>
                )}
                {tfaEnabled && step === 'idle' && (
                  <button className="btn-deploy" style={{ background: 'var(--down)' }} onClick={() => setStep('disable')}>
                    <span>Desactivar</span><span>→</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {step === 'confirm' && (
            <div className="settings-2fa-setup">
              <p className="settings-hint">
                Escanea el QR con tu app (Google Authenticator, Authy) o ingresa la clave manualmente.
              </p>
              {qrUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrUrl} alt="QR 2FA" className="settings-qr" />
              )}
              <div className="settings-secret">
                <span className="field-label">Clave manual</span>
                <code className="settings-secret-code">{secret}</code>
              </div>
              <div className="field-group" style={{ marginTop: 16 }}>
                <label className="field-label">Código de verificación</label>
                <input className="field-input" type="text" placeholder="123456" maxLength={6}
                  value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
              <button className="btn-deploy" style={{ marginTop: 12 }} onClick={handleEnable}>
                <span>Confirmar y activar</span><span>→</span>
              </button>
            </div>
          )}

          {step === 'disable' && (
            <div className="settings-2fa-setup">
              <div className="field-group">
                <label className="field-label">Ingresa un código 2FA para confirmar</label>
                <input className="field-input" type="text" placeholder="123456" maxLength={6}
                  value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
              <button className="btn-deploy" style={{ marginTop: 12, background: 'var(--down)' }} onClick={handleDisable}>
                <span>Confirmar desactivación</span><span>→</span>
              </button>
            </div>
          )}

          {error && <p className="login-error" style={{ marginTop: 8 }}>{error}</p>}
          {msg   && <p className="deploy-success" style={{ marginTop: 8 }}>{msg}</p>}
        </div>
      </div>

      {/* Cambio de contraseña */}
      <div className="settings-section reveal in d1" style={{ marginTop: 40 }}>
        <div className="settings-section-title">// cambiar contraseña</div>
        <div className="settings-card">
          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field-group">
              <label className="field-label">Contraseña actual</label>
              <input className="field-input" type="password" value={pwCurrent}
                onChange={(e) => setPwCurrent(e.target.value)} required />
            </div>
            <div className="field-group">
              <label className="field-label">Nueva contraseña</label>
              <input className="field-input" type="password" value={pwNew}
                onChange={(e) => setPwNew(e.target.value)} minLength={8} required />
            </div>
            <div className="field-group">
              <label className="field-label">Confirmar nueva contraseña</label>
              <input className="field-input" type="password" value={pwConfirm}
                onChange={(e) => setPwConfirm(e.target.value)} required />
            </div>
            {pwError && <p className="login-error">{pwError}</p>}
            <button className="btn-deploy" type="submit" disabled={pwSaving} style={{ alignSelf: 'flex-start' }}>
              <span>{pwSaving ? 'Guardando...' : 'Cambiar contraseña'}</span>
              <span>{pwSaving ? '⟳' : '→'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Webhook */}
      <div className="settings-section reveal in d1" style={{ marginTop: 40 }}>
        <div className="settings-section-title">// webhook de deploys (CI/CD)</div>
        <div className="settings-card">
          <div className="settings-hint">
            Usa esta URL en GitHub Actions, Bitbucket Pipelines o cualquier CI para registrar deploys automáticamente.
          </div>
          <div className="settings-code-block">
            <code>POST {webhookUrl}</code>
          </div>
          <div className="settings-hint" style={{ marginTop: 12 }}>
            Header requerido: <code>x-webhook-secret: {'{WEBHOOK_SECRET del .env}'}</code>
          </div>
          <div className="settings-hint" style={{ marginTop: 8 }}>
            Body: <code>{'{ "sitio": "cancha", "mensaje": "Deploy v1.2", "ref": "refs/heads/main", "commit": "abc1234" }'}</code>
          </div>
          <div className="settings-section-title" style={{ marginTop: 20 }}>// GitHub Actions (ejemplo)</div>
          <pre className="deploy-terminal-output" style={{ background: '#0d0d0d', padding: '16px 20px', fontSize: 11, maxHeight: 'none' }}>{`- name: Notify MartinHQ
  run: |
    curl -X POST ${webhookUrl} \\
      -H "Content-Type: application/json" \\
      -H "x-webhook-secret: \${{ secrets.WEBHOOK_SECRET }}" \\
      -d '{"sitio":"cancha","mensaje":"Deploy \${{ github.ref_name }}","commit":"\${{ github.sha }}"}'`}
          </pre>
        </div>
      </div>

      {/* Push Notifications */}
      <PushSection toast={toast} />
    </>
  );
}

function PushSection({ toast }: { toast: ToastFn }) {
  const [supported, setSupported]   = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [vapidKey, setVapidKey]     = useState('');
  const [loading, setLoading]       = useState(false);
  const [testing, setTesting]       = useState(false);

  useEffect(() => {
    const ok = 'serviceWorker' in navigator && 'PushManager' in window;
    setSupported(ok);
    if (!ok) return;

    // Register SW if not already registered
    navigator.serviceWorker.register('/sw.js').catch(() => {});

    api.pushVapidKey()
      .then((d) => setVapidKey(d.publicKey))
      .catch(() => {});

    navigator.serviceWorker.ready.then((reg) =>
      reg.pushManager.getSubscription().then((sub) => setSubscribed(!!sub))
    );
  }, []);

  async function handleSubscribe() {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      await api.pushSubscribe(sub.toJSON());
      setSubscribed(true);
      toast('Notificaciones push activadas en este dispositivo');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error al activar push', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleUnsub() {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      await sub.unsubscribe();
      await api.pushUnsubscribe(sub.endpoint).catch(() => {});
      setSubscribed(false);
      toast('Desuscrito de notificaciones push', 'warn');
    } finally {
      setLoading(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    try { await api.pushTest(); toast('Notificación de prueba enviada'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Error', 'error'); }
    finally { setTesting(false); }
  }

  return (
    <div className="settings-section reveal in d2" style={{ marginTop: 40 }}>
      <div className="settings-section-title">// notificaciones push</div>
      <div className="settings-card">
        {!supported ? (
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>Tu navegador no soporta Push Notifications.</p>
        ) : !vapidKey ? (
          <div>
            <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 10 }}>
              Push no configurado. Genera claves VAPID y agrégalas al <code>.env</code> del VPS:
            </p>
            <pre className="deploy-terminal-output" style={{ background: '#0d0d0d', padding: '12px 16px', fontSize: 11, maxHeight: 'none' }}>
              {`npx web-push generate-vapid-keys\n\n# Luego en .env:\nVAPID_PUBLIC_KEY=Bxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\nVAPID_PRIVATE_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}
            </pre>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="settings-row">
              <div>
                <div className="settings-label">Estado en este dispositivo</div>
                <div className="settings-value" style={{ color: subscribed ? 'var(--up)' : 'var(--muted)', fontWeight: 600 }}>
                  {subscribed ? '● Activo' : '○ Inactivo'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {subscribed ? (
                  <button className="btn-deploy" style={{ background: 'var(--down)' }} onClick={handleUnsub} disabled={loading}>
                    <span>{loading ? '...' : 'Desactivar'}</span><span>→</span>
                  </button>
                ) : (
                  <button className="btn-deploy" onClick={handleSubscribe} disabled={loading}>
                    <span>{loading ? 'Activando...' : 'Activar notificaciones'}</span><span>→</span>
                  </button>
                )}
              </div>
            </div>
            {subscribed && (
              <div>
                <button className="btn-check-now" onClick={handleTest} disabled={testing}>
                  {testing ? 'Enviando...' : 'Enviar notificación de prueba →'}
                </button>
                <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
                  Recibirás alertas críticas (sitio caído, SSL expirando) en este dispositivo aunque el panel esté cerrado.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw     = window.atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
