import React, { useState } from 'react';
import {
  History,
  CheckCircle2,
  Clock,
  Search,
  FolderSearch,
  ListPlus,
  PackagePlus,
  Play,
  Trash2,
  Disc3,
  Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function HistoryPanel({ onLoadIntoWorkspace }) {
  const {
    history,
    setHistory,
    updateHistoryStatus,
    setCurrentCollection,
    setArtistView,
    requestAddToCrate,
    requestAddToMyList,
    playQueueAt,
    askConfirm,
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

  // Extract normalized tracks from any history item payload (rawCollection or crate package)
  const extractTracksFromHistoryItem = (item) => {
    const rawTracks = item.payload?.rawCollection?.tracks || item.payload?.tracks || [];
    return rawTracks.map((t, idx) => ({
      id: t.id || `hist-trk-${item.id}-${idx}`,
      trackNumber: t.trackNumber || idx + 1,
      title: t.title || 'Canción',
      artist: t.artist || '',
      album: t.album || item.title,
      cover: t.cover || item.cover || '',
      durationMs: t.durationMs || 0,
      url: t.url || t.ytMatch?.url || '',
      videoId: t.videoId || t.ytMatch?.videoId || '',
      ytTitle: t.ytTitle || t.ytMatch?.title || ''
    }));
  };

  const handleOpenInSearch = (item) => {
    if (item.payload?.rawCollection) {
      setArtistView(null);
      setCurrentCollection(item.payload.rawCollection);
      onLoadIntoWorkspace();
      showToast(`Cargado en el Buscador: ${item.title}`, 'info');
    } else if (item.payload?.tracks) {
      setArtistView(null);
      setCurrentCollection({
        id: item.id,
        title: item.title,
        artist: '',
        cover: item.cover || '',
        sourceType: 'Desde Historial',
        tracks: item.payload.tracks.map((t, idx) => ({
          ...t,
          id: t.id || `ht-${idx}`,
          selected: true,
          ytMatch: t.url ? { url: t.url, videoId: t.videoId, title: t.title, precision: 'match' } : null,
          matchStatus: t.url ? 'matched' : 'idle'
        }))
      });
      onLoadIntoWorkspace();
      showToast(`Cargado en el Buscador: ${item.title}`, 'info');
    }
  };

  const handleSaveHistoryToMyLists = (item) => {
    const trks = extractTracksFromHistoryItem(item);
    if (!trks.length) {
      showToast('Este registro no contiene pistas individuales.', 'error');
      return;
    }
    requestAddToMyList(trks, item.title);
  };

  const handlePlayHistoryItem = (item) => {
    const trks = extractTracksFromHistoryItem(item);
    if (!trks.length) return;
    playQueueAt(trks, 0);
  };

  const handleSendHistoryToCrate = (item) => {
    const trks = extractTracksFromHistoryItem(item).filter((t) => Boolean(t.url));
    if (!trks.length) {
      showToast('Ábrelo primero con "Cargar en Buscador" para buscar sus enlaces de YouTube.', 'info');
      return;
    }
    requestAddToCrate({
      id: item.id,
      packageName: item.payload?.packageName || item.title,
      cover: item.cover || '',
      tracks: trks
    });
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
            Desde aquí puedes reproducir, guardar directamente en <strong>Mis Listas</strong>, pasar a <strong>Bandejas JD</strong> o volver a abrir un álbum en el Buscador.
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
              title={`Filtrar historial por: ${tab.label}`}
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
              onClick={() =>
                askConfirm({
                  title: 'Vaciar todo el historial',
                  message: `¿Seguro que quieres borrar los ${history.length} registros de tu historial musical?`,
                  confirmLabel: 'Sí, borrar historial',
                  onConfirm: () => setHistory([])
                })
              }
              title="Borrar todos los registros del historial musical (pide confirmación)"
              className="px-3.5 py-2 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20"
            >
              Vaciar historial
            </button>
          )}
        </div>
      </div>

      {!filtered.length ? (
        <div className="py-16 text-center opacity-60 text-sm">
          No hay registros en esta categoría todavía.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const trks = extractTracksFromHistoryItem(item);
            const hasUrls = trks.some((t) => Boolean(t.url));
            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl theme-surface flex flex-col lg:flex-row lg:items-center justify-between gap-4"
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
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-sm sm:text-base truncate">{item.title}</h4>
                      {statusBadge(item.status)}
                    </div>
                    <p className="text-xs opacity-70 truncate mt-1">
                      {item.subtitle} • <span className="font-mono">{formatDate(item.timestamp)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {trks.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handlePlayHistoryItem(item)}
                        title="Reproducir en el cuadro de mandos"
                        className="px-3 py-2 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5 hover:scale-105 transition"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Escuchar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSaveHistoryToMyLists(item)}
                        title="Guardar estas canciones en Mis Listas"
                        className="px-3 py-2 rounded-full text-xs font-bold theme-surface hover:opacity-100 opacity-90 flex items-center gap-1.5"
                      >
                        <ListPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent-secondary)' }} />
                        <span>A Mis Listas</span>
                      </button>
                    </>
                  )}

                  {hasUrls && (
                    <button
                      type="button"
                      onClick={() => handleSendHistoryToCrate(item)}
                      title="Enviar directamente a una Bandeja JDownloader"
                      className="px-3 py-2 rounded-full text-xs font-bold theme-surface hover:opacity-100 opacity-90 flex items-center gap-1.5"
                    >
                      <PackagePlus className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                      <span>A Bandeja</span>
                    </button>
                  )}

                  {item.payload && (
                    <button
                      type="button"
                      onClick={() => handleOpenInSearch(item)}
                      title="Carga este álbum o lista en la pantalla principal del Buscador para seleccionar pistas o buscar enlaces"
                      className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5 hover:opacity-100 opacity-85"
                    >
                      <FolderSearch className="w-3.5 h-3.5" />
                      <span>Ver en Buscador</span>
                    </button>
                  )}

                  {item.status !== 'sent' ? (
                    <button
                      onClick={() => updateHistoryStatus(item.id, 'sent')}
                      title="Marcar manualmente como pasado a JDownloader"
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

                  <button
                    onClick={() =>
                      askConfirm({
                        title: 'Eliminar entrada del historial',
                        message: `¿Quitar "${item.title}" del historial?`,
                        confirmLabel: 'Eliminar',
                        onConfirm: () =>
                          setHistory((prev) => prev.filter((h) => h.id !== item.id))
                      })
                    }
                    className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    title="Eliminar del historial"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
