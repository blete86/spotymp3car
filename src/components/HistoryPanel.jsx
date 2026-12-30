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
    requestAddToCrate,
    showToast
  } = useApp();

  const [filter, setFilter] = useState('all');

  const filtered = history.filter((item) => (filter === 'all' ? true : item.status === filter));

  const statusBadge = (status) => {
    if (status === 'sent') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" /> Pasado a JD
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400">
          <Clock className="w-3.5 h-3.5" /> En Bandeja
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-400">
        <Search className="w-3.5 h-3.5" /> Buscado
      </span>
    );
  };

  const handleReload = (item) => {
    if (item.payload?.rawCollection) {
      setCurrentCollection(item.payload.rawCollection);
      onOpenWorkspace();
      showToast(`Reabierto: ${item.title}`, 'info');
    } else if (item.payload?.tracks) {
      requestAddToCrate(item.payload);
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
    <div className="space-y-6 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold flex items-center gap-2.5">
            <History className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
            <span>Historial Musical</span>
          </h2>
          <p className="text-xs opacity-70 mt-1">
            Registro de tus búsquedas, discos pendientes en bandejas y descargas enviadas a JDownloader.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `Todos (${history.length})` },
            { id: 'pending', label: `En Bandeja (${history.filter((h) => h.status === 'pending').length})` },
            { id: 'sent', label: `Pasados a JD (${history.filter((h) => h.status === 'sent').length})` },
            { id: 'searched', label: `Buscados (${history.filter((h) => h.status === 'searched').length})` }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold transition ${
                filter === tab.id ? 'theme-btn-primary animate-elastic' : 'theme-surface opacity-75 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          ))}

          {history.length > 0 && (
            <button
              onClick={() => setHistory([])}
              className="px-3.5 py-2 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {!filtered.length ? (
        <div className="py-16 text-center opacity-60 text-sm">
          No hay elementos en esta vista todavía.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-2xl theme-surface flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                {item.cover ? (
                  <img
                    src={item.cover}
                    alt={item.title}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 shadow-md"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl theme-elevated flex items-center justify-center shrink-0">
                    <Disc3 className="w-6 h-6 opacity-50" />
                  </div>
                )}
                <div className="min-w-0">
                  <h4 className="font-bold text-sm sm:text-base truncate">{item.title}</h4>
                  <p className="text-xs opacity-70 truncate mt-0.5">
                    {item.subtitle} • <span className="font-mono">{formatDate(item.timestamp)}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {statusBadge(item.status)}

                {item.status !== 'sent' ? (
                  <button
                    onClick={() => updateHistoryStatus(item.id, 'sent')}
                    title="Marcar como pasado a JDownloader"
                    className="p-2 rounded-full hover:bg-white/10 opacity-75 hover:opacity-100"
                  >
                    <Check className="w-4 h-4 text-emerald-400" />
                  </button>
                ) : (
                  <button
                    onClick={() => updateHistoryStatus(item.id, 'pending')}
                    title="Volver a marcar como pendiente"
                    className="p-2 rounded-full hover:bg-white/10 opacity-75 hover:opacity-100"
                  >
                    <Clock className="w-4 h-4 text-amber-400" />
                  </button>
                )}

                {item.payload && (
                  <button
                    onClick={() => handleReload(item)}
                    className="px-3.5 py-2 rounded-full text-xs font-semibold theme-elevated flex items-center gap-1.5 hover:opacity-90"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reabrir</span>
                  </button>
                )}

                <button
                  onClick={() => setHistory((prev) => prev.filter((h) => h.id !== item.id))}
                  className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
