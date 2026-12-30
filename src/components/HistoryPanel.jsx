import React, { useState } from 'react';
import {
  History,
  CheckCircle2,
  Clock,
  Search,
  RotateCcw,
  Trash2,
  Disc3,
  Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function HistoryPanel({ onOpenWorkspace }) {
  const {
    history,
    setHistory,
    updateHistoryStatus,
    setCurrentCollection,
    addPackageToCrate,
    showToast
  } = useApp();

  const [filter, setFilter] = useState('all'); // 'all' | 'sent' | 'pending' | 'searched'

  const filtered = history.filter((item) => (filter === 'all' ? true : item.status === filter));

  const statusBadge = (status) => {
    if (status === 'sent') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" /> Pasado a JDownloader
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
          <Clock className="w-3 h-3" /> Pendiente en Bandeja
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
        <Search className="w-3 h-3" /> Solo Buscado
      </span>
    );
  };

  const handleReload = (item) => {
    if (item.payload?.rawCollection) {
      setCurrentCollection(item.payload.rawCollection);
      onOpenWorkspace();
      showToast(`Cargado del historial: ${item.title}`, 'info');
    } else if (item.payload?.tracks) {
      addPackageToCrate(item.payload);
    }
  };

  const formatDate = (ts) => {
    if (!ts) return '';
    return new Date(ts).toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="theme-card rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <History className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
            <span>Historial y Control de Estado</span>
          </h2>
          <p className="text-xs opacity-75 mt-1">
            Consulta todo lo que has buscado, lo que tienes pendiente y lo que ya has pasado a JDownloader.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Todos (${history.length})` },
            { id: 'pending', label: `Pendientes (${history.filter((h) => h.status === 'pending').length})` },
            { id: 'sent', label: `Pasados a JD (${history.filter((h) => h.status === 'sent').length})` },
            { id: 'searched', label: `Solo Buscados (${history.filter((h) => h.status === 'searched').length})` }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                filter === tab.id ? 'theme-btn-primary' : 'theme-surface opacity-75 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          ))}

          {history.length > 0 && (
            <button
              onClick={() => setHistory([])}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 ml-1"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {!filtered.length ? (
        <div className="py-12 text-center opacity-65 text-xs">
          No hay registros en esta categoría todavía.
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
          {filtered.map((item) => (
            <div key={item.id} className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {item.cover ? (
                  <img
                    src={item.cover}
                    alt={item.title}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl theme-elevated flex items-center justify-center shrink-0">
                    <Disc3 className="w-5 h-5 opacity-50" />
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="font-bold text-sm truncate">{item.title}</h4>
                  <p className="text-xs opacity-70 truncate">
                    {item.subtitle} • <span className="font-mono">{formatDate(item.timestamp)}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {statusBadge(item.status)}

                {item.status !== 'sent' && (
                  <button
                    onClick={() => updateHistoryStatus(item.id, 'sent')}
                    title="Marcar manualmente como ya pasado a JDownloader"
                    className="p-2 rounded-xl theme-surface hover:opacity-100 opacity-75 text-xs"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  </button>
                )}

                {item.status === 'sent' && (
                  <button
                    onClick={() => updateHistoryStatus(item.id, 'pending')}
                    title="Marcar como pendiente de nuevo"
                    className="p-2 rounded-xl theme-surface hover:opacity-100 opacity-75 text-xs"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                  </button>
                )}

                {item.payload && (
                  <button
                    onClick={() => handleReload(item)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-elevated flex items-center gap-1.5 hover:opacity-90"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reabrir</span>
                  </button>
                )}

                <button
                  onClick={() => setHistory((prev) => prev.filter((h) => h.id !== item.id))}
                  className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
