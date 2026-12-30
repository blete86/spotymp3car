import React from 'react';
import { Cloud } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function SyncCloudButton() {
  const { syncStatus, hasUnsyncedChanges, lastSyncedAt, syncNow } = useApp();

  const timeLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : 'Pendiente';

  let dotClass = 'bg-emerald-400';
  let statusTip = `Sincronizado (${timeLabel}). Auto-sync cada 10 min si hay cambios. Clic para forzar sync ahora.`;

  if (syncStatus === 'syncing') {
    dotClass = 'bg-sky-400 animate-ping';
    statusTip = 'Sincronizando con Cloudflare Worker / KV...';
  } else if (syncStatus === 'error') {
    dotClass = 'bg-red-500';
    statusTip = 'Error en última sincronización remota (guardado en local OK). Clic para reintentar.';
  } else if (hasUnsyncedChanges || syncStatus === 'dirty') {
    dotClass = 'bg-amber-400';
    statusTip = 'Guardado en navegador. Pendiente del próximo ciclo automático (10 min). Clic para sincronizar ya.';
  }

  return (
    <button
      type="button"
      onClick={() => syncNow({ silent: false })}
      disabled={syncStatus === 'syncing'}
      title={statusTip}
      aria-label="Sincronizar con la nube"
      className="relative p-2 rounded-full theme-surface hover:scale-105 active:scale-95 transition flex items-center justify-center shrink-0"
    >
      <Cloud
        className={`w-4 h-4 transition-opacity ${syncStatus === 'syncing' ? 'opacity-60' : 'opacity-90'}`}
        style={{ color: 'var(--accent-primary)' }}
      />
      <span
        className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-black/40 ${dotClass}`}
      />
    </button>
  );
}
