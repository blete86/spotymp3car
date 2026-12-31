import AppLogo from './AppLogo';
import React, { useState } from 'react';
import { Lock, Server, KeyRound, ArrowRight, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function LockScreen() {
  const { config, verifyUnlock } = useApp();
  const [workerUrl, setWorkerUrl] = useState(config.workerUrl || '');
  const [accessKey, setAccessKey] = useState(config.accessKey || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await verifyUnlock(workerUrl, accessKey);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
           style={{ background: 'radial-gradient(circle, var(--accent-primary), transparent)' }} />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
           style={{ background: 'radial-gradient(circle, var(--accent-tertiary), transparent)' }} />

      <div className="theme-card w-full max-w-md rounded-3xl p-8 relative z-10">
        <div className="flex flex-col items-center text-center mb-7">
          <AppLogo className="w-20 h-20 mb-4 drop-shadow-lg" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono mb-3 theme-elevated"
               style={{ color: 'var(--accent-primary)' }}>
            <ShieldCheck className="w-3.5 h-3.5" /> ACCESO PRIVADO PROTEGIDO
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Sonar<span style={{ color: 'var(--accent-primary)' }}>Sync</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Conecta tu Cloudflare Worker personal e introduce tu Clave Maestra
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
                   style={{ color: 'var(--text-secondary)' }}>
              URL de tu Cloudflare Worker
            </label>
            <div className="relative">
              <Server className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="url"
                required
                placeholder="https://sonarsync.tu-subdominio.workers.dev"
                value={workerUrl}
                onChange={(e) => setWorkerUrl(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl text-sm theme-surface focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
                   style={{ color: 'var(--text-secondary)' }}>
              Clave Maestra / PIN (SECRET_ACCESS_KEY)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                type="password"
                required
                placeholder="••••••••••••••••"
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl text-sm theme-surface focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            title="Verificar clave maestra y desbloquear SonarSync"
            disabled={loading}
            className="theme-btn-primary w-full py-3.5 rounded-xl flex items-center justify-center gap-2 text-sm shadow-lg"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Verificando cerradura...
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" /> Desbloquear SonarSync <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-[11px] text-center mt-6 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Tus credenciales se almacenan únicamente en el almacenamiento local de tu dispositivo y viajan cifradas por HTTPS hacia tu Worker.
        </p>
      </div>
    </div>
  );
}
