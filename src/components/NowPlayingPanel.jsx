import React, { useState, useMemo, useEffect } from 'react';
import {
  Radio,
  Play,
  Pause,
  Square,
  Heart,
  ListPlus,
  PackagePlus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Clock,
  Disc3
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function NowPlayingPanel({ onBackToSearch }) {
  const {
    workerFetch,
    propagateTrackMetadata,
    playbackSession,
    playerQueue,
    playerIndex,
    isPlaying,
    resumePlaybackSession,
    stopPlayback,
    clearPlaybackSession,
    isFavoriteTrack,
    toggleFavoriteTrack,
    requestAddToMyList,
    requestAddToCrate,
    askConfirm,
    showToast
  } = useApp();

  const [viewMode, setViewMode] = useState('all'); // 'all' | 'upcoming' | 'played'

  const queue = playbackSession?.queue || [];

  // Auto-enrich Year & Genre silently in background for active Reproducción queue
  useEffect(() => {
    const missing = queue.filter((t) => !t.metaChecked && (!t.year || !t.genre));
    if (!missing.length) return;
    let cancelled = false;

    (async () => {
      for (let i = 0; i < missing.length; i += 8) {
        if (cancelled) break;
        const slice = missing.slice(i, i + 8).map((t, idx) => ({
          id: t.id || `np-${i + idx}`,
          spotifyTrackId: t.spotifyTrackId || '',
          title: t.title,
          artist: t.artist
        }));
        try {
          const res = await workerFetch('/api/covers/hydrate', {
            method: 'POST',
            body: JSON.stringify({ tracks: slice })
          });
          if (cancelled) break;
          const metaMap = res.meta || {};
          const byNorm = {};
          for (const item of slice) {
            byNorm[`${(item.artist || '').trim().toLowerCase()}::${(item.title || '').trim().toLowerCase()}`] = {
              ...(metaMap[item.id] || {}),
              checked: true
            };
          }
          if (Object.keys(byNorm).length > 0) propagateTrackMetadata(byNorm);
        } catch {
          break;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [queue.length, workerFetch, propagateTrackMetadata]); // eslint-disable-line
  const activeIdx =
    playerIndex >= 0 && playerQueue.length === queue.length
      ? playerIndex
      : Math.min(Math.max(0, playbackSession?.lastIndex || 0), Math.max(0, queue.length - 1));

  const playedSet = useMemo(
    () => new Set(playbackSession?.playedIndices || []),
    [playbackSession?.playedIndices]
  );

  const isLiveDeckActive = playerIndex >= 0 && playerQueue.length > 0 && !playbackSession?.isStopped;

  const displayedItems = useMemo(() => {
    const indexed = queue.map((trk, idx) => ({
      trk,
      idx,
      isCurrent: idx === activeIdx,
      wasPlayed: playedSet.has(idx) && idx !== activeIdx,
      isUpcoming: idx > activeIdx
    }));

    if (viewMode === 'played') {
      return indexed.filter((x) => playedSet.has(x.idx));
    }
    if (viewMode === 'upcoming') {
      return indexed.filter((x) => x.idx >= activeIdx);
    }
    return indexed;
  }, [queue, activeIdx, playedSet, viewMode]);

  if (!queue.length) {
    return (
      <div className="py-16 text-center space-y-4 animate-reveal">
        <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center theme-surface">
          <Radio className="w-9 h-9 opacity-55" style={{ color: 'var(--accent-primary)' }} />
        </div>
        <h2 className="text-xl font-extrabold">No hay ninguna cola en Reproducción todavía</h2>
        <p className="text-xs opacity-70 max-w-md mx-auto leading-relaxed">
          Cuando reproduzcas una playlist, álbum, artista o lista personal, quedará guardada automáticamente aquí para que puedas ver las canciones escuchadas, las próximas y continuar donde lo dejaste incluso tras cambiar de sección o pulsar Stop.
        </p>
        <button
          type="button"
          title="Ir al buscador musical para iniciar una reproducción"
          onClick={onBackToSearch}
          className="theme-btn-primary px-6 py-3 text-xs inline-flex items-center gap-2"
        >
          <span>Ir a Descubrir Música</span>
        </button>
      </div>
    );
  }

  const currentTrack = queue[activeIdx];
  const upcomingCount = Math.max(0, queue.length - activeIdx - 1);
  const playedCount = playedSet.size;

  const handleSaveQueueToMyList = () => {
    requestAddToMyList(queue, playbackSession.sourceTitle || 'Cola de Reproducción');
  };

  const handleSendQueueToCrate = () => {
    const withUrl = queue.filter((t) => Boolean(t.url));
    if (!withUrl.length) {
      showToast('Reproduce las pistas o busca sus enlaces primero para enviarlas a JDownloader.', 'info');
      return;
    }
    requestAddToCrate({
      id: `playing-session-${Date.now()}`,
      packageName: playbackSession.sourceTitle || 'Sesión en Reproducción',
      cover: playbackSession.sourceCover || withUrl[0]?.cover || '',
      tracks: withUrl.map((t, i) => ({
        trackNumber: i + 1,
        title: t.title,
        artist: t.artist,
        durationMs: t.durationMs || 0,
        url: t.url,
        videoId: t.videoId
      }))
    });
  };

  return (
    <div className="space-y-6 animate-reveal">
      {/* SESSION HERO HEADER */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0 flex-1">
          {playbackSession.sourceCover || currentTrack?.cover ? (
            <img
              src={playbackSession.sourceCover || currentTrack?.cover}
              alt={playbackSession.sourceTitle}
              className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl object-cover shadow-2xl shrink-0"
            />
          ) : (
            <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl theme-surface flex items-center justify-center shrink-0">
              <Disc3 className="w-12 h-12 opacity-45" />
            </div>
          )}

          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[11px] font-mono font-bold uppercase px-3 py-1 rounded-full theme-elevated flex items-center gap-1.5"
                style={{ color: 'var(--accent-primary)' }}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isLiveDeckActive && isPlaying ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'
                  }`}
                />
                <span>
                  {isLiveDeckActive
                    ? isPlaying
                      ? 'SONANDO AHORA'
                      : 'EN PAUSA'
                    : 'SESIÓN DETENIDA · LISTA PARA CONTINUAR'}
                </span>
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold truncate">
              {playbackSession.sourceTitle || 'Lista en Reproducción'}
            </h2>

            {currentTrack && (
              <p className="text-xs sm:text-sm opacity-85 truncate">
                Posición actual (#{activeIdx + 1}):{' '}
                <strong>
                  {currentTrack.artist} — {currentTrack.title}
                </strong>
              </p>
            )}

            <p className="text-xs opacity-65 font-mono">
              {queue.length} pistas en total • {playedCount} escuchadas • {upcomingCount} próximas
            </p>
          </div>
        </div>

        {/* CONTINUE / STOP / SAVE SESSION ACTIONS */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isLiveDeckActive ? (
            <button
              type="button"
              title="Reanudar la reproducción exactamente desde la pista actual"
              onClick={() => resumePlaybackSession(activeIdx)}
              className="theme-btn-primary px-6 py-3.5 text-xs sm:text-sm flex items-center gap-2 shadow-xl"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar desde #{activeIdx + 1}</span>
            </button>
          ) : (
            <button
              type="button"
              title="Detener audio y ocultar barra inferior conservando toda esta cola aquí"
              onClick={stopPlayback}
              className="px-5 py-3 rounded-full text-xs font-bold bg-red-500/15 text-red-400 hover:bg-red-500 hover:text-white flex items-center gap-2 transition"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop (Conservar lista aquí)</span>
            </button>
          )}

          <button
            type="button"
            title="Guardar toda esta cola de reproducción en una lista de Mis Listas"
            onClick={handleSaveQueueToMyList}
            className="px-4 py-3 rounded-full text-xs font-bold theme-surface hover:opacity-100 opacity-90 flex items-center gap-1.5"
          >
            <ListPlus className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
            <span>A Mis Listas...</span>
          </button>

          <button
            type="button"
            title="Enviar las canciones de esta cola a una Bandeja JDownloader"
            onClick={handleSendQueueToCrate}
            className="px-4 py-3 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5"
          >
            <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>A Bandeja JD...</span>
          </button>

          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: 'Vaciar sesión de Reproducción',
                message: `¿Seguro que quieres cerrar y vaciar la lista "${playbackSession.sourceTitle}" de la sección Reproducción?`,
                confirmLabel: 'Vaciar sesión',
                onConfirm: clearPlaybackSession
              })
            }
            className="p-3 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
            title="Limpiar cola de reproducción"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* VIEW FILTER PILLS: Cola Completa | Próximas | Ya Escuchadas */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: `Cola Completa (${queue.length})` },
          { id: 'upcoming', label: `Actual y Próximas (${upcomingCount + 1})` },
          { id: 'played', label: `Ya Escuchadas (${playedCount})` }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            title={`Cambiar vista a: ${tab.label}`}
            onClick={() => setViewMode(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
              viewMode === tab.id
                ? 'theme-btn-primary animate-elastic shadow-md'
                : 'theme-surface opacity-75 hover:opacity-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* QUEUE TRACK ROWS */}
      <div className="space-y-1.5">
        {displayedItems.map(({ trk, idx, isCurrent, wasPlayed }) => {
          const favActive = isFavoriteTrack(trk);
          return (
            <div
              key={`${trk.id || idx}-${idx}`}
              className={`p-3 rounded-2xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition ${
                isCurrent
                  ? 'theme-elevated ring-1 shadow-lg'
                  : wasPlayed
                  ? 'theme-surface opacity-70 hover:opacity-100'
                  : 'theme-surface hover:opacity-95'
              }`}
              style={isCurrent ? { '--tw-ring-color': 'var(--accent-primary)' } : undefined}
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => resumePlaybackSession(idx)}
                  title={isCurrent ? 'Reproducir desde aquí' : 'Saltar a esta canción'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition ${
                    isCurrent ? 'theme-btn-primary' : 'theme-elevated hover:scale-105'
                  }`}
                  style={!isCurrent ? { color: 'var(--accent-primary)' } : undefined}
                >
                  {isCurrent && isLiveDeckActive && isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                <span className="w-7 text-xs font-mono opacity-55 shrink-0">
                  #{String(idx + 1).padStart(2, '0')}
                </span>

                {trk.cover && (
                  <img
                    src={trk.cover}
                    alt={trk.title}
                    loading="lazy"
                    className="w-11 h-11 rounded-xl object-cover shrink-0 shadow hidden sm:block"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold truncate">{trk.title}</p>
                    {isCurrent && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold theme-surface shrink-0"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {isLiveDeckActive ? 'En curso' : 'Punto de continuación'}
                      </span>
                    )}
                    {wasPlayed && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-3 h-3" /> Escuchada
                      </span>
                    )}
                    {!isCurrent && !wasPlayed && idx > activeIdx && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono opacity-60 theme-elevated shrink-0">
                        <Clock className="w-3 h-3" /> Próxima
                      </span>
                    )}
                  </div>

                  <div className="text-xs opacity-65 truncate flex items-center gap-1.5 flex-wrap mt-0.5">
                    <span className="truncate">{trk.artist}</span>
                    {trk.year && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-mono theme-elevated">
                        {trk.year}
                      </span>
                    )}
                    {trk.genre && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] theme-elevated">
                        {trk.genre}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Quick Actions: Heart -> Favoritas, Add to List, External YouTube Link */}
              <div className="flex items-center gap-1.5 shrink-0 ml-12 sm:ml-0">
                <button
                  type="button"
                  onClick={() => toggleFavoriteTrack(trk)}
                  title={favActive ? 'Quitar de Favoritas' : 'Añadir directo a Favoritas'}
                  className="p-2 rounded-full hover:bg-white/10 transition"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      favActive ? 'fill-current text-rose-500 animate-liquid' : 'opacity-65 hover:opacity-100'
                    }`}
                    style={favActive ? { color: 'var(--accent-primary)' } : undefined}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => requestAddToMyList([trk], `${trk.artist} — ${trk.title}`)}
                  title="Añadir a una lista de Mis Listas..."
                  className="p-2 rounded-full hover:bg-white/10 opacity-75 hover:opacity-100"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                </button>

                {trk.url && (
                  <a
                    href={trk.url}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir en YouTube"
                    className="p-2 rounded-full hover:bg-white/10 opacity-75 hover:opacity-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
