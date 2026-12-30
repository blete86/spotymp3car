import React, { useState } from 'react';
import {
  ListMusic,
  Play,
  Star,
  ListPlus,
  Edit3,
  Trash2,
  Check,
  X,
  Sparkles,
  PackagePlus,
  ExternalLink,
  Music2,
  Loader2
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MyListsPanel({ onBackToSearch }) {
  const {
    config,
    workerFetch,
    propagateResolvedUrl,
    myListsState,
    activeMyListObj,
    createMyList,
    renameMyList,
    renameTrackInMyList,
    setDefaultMyList,
    setActiveMyListId,
    deleteMyList,
    removeTrackFromMyList,
    clearMyList,
    requestAddToCrate,
    playQueueAt,
    setAutoAdvance,
    askConfirm,
    showToast
  } = useApp();

  const [showNewInput, setShowNewInput] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [editingListTitle, setEditingListTitle] = useState(false);
  const [listTitleDraft, setListTitleDraft] = useState('');

  const [editingTrackId, setEditingTrackId] = useState(null);
  const [trkArtistDraft, setTrkArtistDraft] = useState('');
  const [trkTitleDraft, setTrkTitleDraft] = useState('');

  const [resolvingUrls, setResolvingUrls] = useState(false);

  const tracks = activeMyListObj?.tracks || [];
  const isDefault = activeMyListObj?.id === myListsState.defaultListId;
  const withUrlCount = tracks.filter((t) => Boolean(t.url)).length;

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    createMyList(newListName.trim(), false);
    setNewListName('');
    setShowNewInput(false);
  };

  // Continuous playback of the whole list from track #1
  const handlePlayWholeList = (continuous = true) => {
    if (!tracks.length) return;
    setAutoAdvance(continuous);
    playQueueAt(tracks, 0);
  };

  // Ensure all tracks in this list have permanent YouTube URLs saved
  const handleResolveMissingUrls = async () => {
    const missing = tracks.filter((t) => !t.url);
    if (!missing.length) {
      showToast('Todas las canciones de esta lista ya tienen su URL guardada.', 'info');
      return;
    }
    setResolvingUrls(true);
    let fixed = 0;
    for (const trk of missing) {
      try {
        const res = await workerFetch('/api/youtube/match', {
          method: 'POST',
          body: JSON.stringify({
            title: trk.title,
            artist: trk.artist,
            album: trk.album || '',
            durationMs: trk.durationMs || 0,
            preferMode: config.preferMode
          })
        });
        if (res.bestMatch?.url) {
          propagateResolvedUrl(trk.artist, trk.title, res.bestMatch);
          fixed += 1;
        }
      } catch {}
    }
    setResolvingUrls(false);
    showToast(`Sincronizadas ${fixed} URLs permanentes en "${activeMyListObj.name}"`, 'success');
  };

  const handleSendListToCrate = async () => {
    if (!tracks.length) return;
    const missing = tracks.filter((t) => !t.url);
    if (missing.length > 0) {
      await handleResolveMissingUrls();
    }
    const readyTracks = (activeMyListObj?.tracks || []).filter((t) => t.url);
    if (!readyTracks.length) {
      showToast('Pulsa primero "Sincronizar URLs faltantes" para enviar a JDownloader.', 'info');
      return;
    }
    requestAddToCrate({
      id: `pkg-${activeMyListObj.id}`,
      packageName: activeMyListObj.name,
      cover: readyTracks[0]?.cover || '',
      tracks: readyTracks.map((t, idx) => ({
        trackNumber: idx + 1,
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
      {/* TOP MY LISTS TABS */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {myListsState.lists.map((lst) => {
            const active = lst.id === activeMyListObj?.id;
            const def = lst.id === myListsState.defaultListId;
            return (
              <button
                key={lst.id}
                type="button"
                onClick={() => {
                  setActiveMyListId(lst.id);
                  setEditingListTitle(false);
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                  active ? 'theme-btn-primary animate-elastic shadow-md' : 'theme-surface opacity-75 hover:opacity-100'
                }`}
              >
                {def && <Star className="w-3.5 h-3.5 fill-current" />}
                <span>{lst.name}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/20">
                  {lst.tracks.length}
                </span>
              </button>
            );
          })}

          {!showNewInput ? (
            <button
              type="button"
              onClick={() => setShowNewInput(true)}
              className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-100 opacity-80 flex items-center gap-1.5"
            >
              <ListPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>+ Crear Lista</span>
            </button>
          ) : (
            <form onSubmit={handleCreate} className="inline-flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                placeholder="Nombre de tu lista..."
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                className="px-3 py-1.5 rounded-full text-xs theme-surface focus:outline-none"
              />
              <button type="submit" className="theme-btn-primary px-3 py-1.5 text-xs">
                Crear
              </button>
              <button
                type="button"
                onClick={() => setShowNewInput(false)}
                className="px-2 py-1.5 text-xs opacity-65"
              >
                ✕
              </button>
            </form>
          )}
        </div>

        {/* List Management Controls */}
        <div className="flex items-center gap-2">
          {!isDefault ? (
            <button
              type="button"
              onClick={() => setDefaultMyList(activeMyListObj.id)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5 opacity-85 hover:opacity-100"
            >
              <Star className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Hacer Predeterminada</span>
            </button>
          ) : (
            <span
              className="px-3 py-1.5 rounded-full text-[11px] font-mono theme-elevated flex items-center gap-1.5"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Star className="w-3.5 h-3.5 fill-current" /> Predeterminada
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setListTitleDraft(activeMyListObj?.name || '');
              setEditingListTitle(true);
            }}
            className="px-3 py-1.5 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5 opacity-85 hover:opacity-100"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Renombrar</span>
          </button>

          {myListsState.lists.length > 1 && (
            <button
              type="button"
              onClick={() =>
                askConfirm({
                  title: 'Eliminar lista personal',
                  message: `¿Seguro que deseas eliminar la lista "${activeMyListObj.name}" y sus ${tracks.length} canciones?`,
                  confirmLabel: 'Eliminar lista',
                  onConfirm: () => deleteMyList(activeMyListObj.id)
                })
              }
              className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
              title="Eliminar lista"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ACTIVE LIST HEADER & PLAYBACK / SYNC CONTROLS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          {editingListTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renameMyList(activeMyListObj.id, listTitleDraft);
                setEditingListTitle(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                autoFocus
                value={listTitleDraft}
                onChange={(e) => setListTitleDraft(e.target.value)}
                className="px-3.5 py-2 rounded-xl text-base font-extrabold theme-surface focus:outline-none"
              />
              <button type="submit" className="theme-btn-primary p-2 rounded-xl">
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingListTitle(false)}
                className="p-2 rounded-xl theme-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <h2 className="text-2xl font-extrabold flex items-center gap-2.5">
              <ListMusic className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
              <span>{activeMyListObj?.name}</span>
            </h2>
          )}
          <p className="text-xs opacity-70 mt-1">
            {tracks.length} canciones • {withUrlCount} con URL de YouTube guardada permanentemente para reproducción inmediata
          </p>
        </div>

        {tracks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handlePlayWholeList(true)}
              className="theme-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Reproducción Continua</span>
            </button>

            {withUrlCount < tracks.length && (
              <button
                type="button"
                onClick={handleResolveMissingUrls}
                disabled={resolvingUrls}
                className="px-4 py-2.5 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5"
              >
                {resolvingUrls ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                )}
                <span>Guardar URLs faltantes ({tracks.length - withUrlCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSendListToCrate}
              className="px-4 py-2.5 rounded-full text-xs font-bold theme-surface hover:opacity-100 opacity-90 flex items-center gap-1.5"
            >
              <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>Pasar a Bandeja JD...</span>
            </button>

            <button
              type="button"
              onClick={() =>
                askConfirm({
                  title: 'Vaciar lista personal',
                  message: `¿Seguro que quieres quitar todas las canciones de "${activeMyListObj.name}"?`,
                  confirmLabel: 'Sí, vaciar lista',
                  onConfirm: () => clearMyList(activeMyListObj.id)
                })
              }
              className="px-3.5 py-2.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar</span>
            </button>
          </div>
        )}
      </div>

      {/* TRACKS IN LIST */}
      {!tracks.length ? (
        <div className="py-16 text-center space-y-4">
          <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center theme-surface">
            <Music2 className="w-9 h-9 opacity-55" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <h3 className="text-lg font-bold">Tu lista &quot;{activeMyListObj?.name}&quot; está vacía</h3>
          <p className="text-xs opacity-70 max-w-md mx-auto">
            Añade canciones, álbumes o playlists desde el Buscador o desde el Historial para escucharlas aquí con reproducción automática continua.
          </p>
          <button
            type="button"
            onClick={onBackToSearch}
            className="theme-btn-primary px-6 py-3 text-xs inline-flex items-center gap-2"
          >
            <span>Explorar Música</span>
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {tracks.map((trk, idx) => {
            const isEditing = editingTrackId === trk.id;
            return (
              <div
                key={trk.id}
                className="p-3 rounded-2xl theme-surface flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:opacity-95 transition"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => playQueueAt(tracks, idx)}
                    title="Reproducir desde esta canción"
                    className="w-9 h-9 rounded-full theme-elevated flex items-center justify-center shrink-0 hover:scale-105 transition"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>

                  <span className="w-6 text-xs font-mono opacity-50 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  {trk.cover && (
                    <img
                      src={trk.cover}
                      alt={trk.title}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 shadow hidden sm:block"
                    />
                  )}

                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameTrackInMyList(
                          activeMyListObj.id,
                          trk.id,
                          trkArtistDraft,
                          trkTitleDraft
                        );
                        setEditingTrackId(null);
                      }}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1"
                    >
                      <input
                        type="text"
                        placeholder="Artista"
                        value={trkArtistDraft}
                        onChange={(e) => setTrkArtistDraft(e.target.value)}
                        className="w-32 px-2.5 py-1.5 rounded-xl text-xs theme-elevated focus:outline-none"
                      />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Título"
                        value={trkTitleDraft}
                        onChange={(e) => setTrkTitleDraft(e.target.value)}
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl text-xs theme-elevated focus:outline-none"
                      />
                      <button type="submit" className="theme-btn-primary p-1.5 rounded-xl">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTrackId(null)}
                        className="p-1.5 rounded-xl theme-elevated"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{trk.title}</p>
                      <p className="text-xs opacity-70 truncate">
                        {trk.artist || 'Artista'} {trk.album ? `• ${trk.album}` : ''}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-12 sm:ml-0">
                  {trk.url ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400">
                      ● URL Guardada
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono opacity-60 theme-elevated">
                      Auto-busca al pulsar Play
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setTrkArtistDraft(trk.artist || '');
                      setTrkTitleDraft(trk.title || '');
                      setEditingTrackId(trk.id);
                    }}
                    title="Editar nombre de canción"
                    className="p-2 rounded-full hover:bg-white/10 opacity-70 hover:opacity-100"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  {trk.url && (
                    <a
                      href={trk.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir URL en YouTube"
                      className="p-2 rounded-full hover:bg-white/10 opacity-70 hover:opacity-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: 'Quitar canción de la lista',
                        message: `¿Quitar "${trk.title}" de la lista "${activeMyListObj.name}"?`,
                        confirmLabel: 'Quitar canción',
                        onConfirm: () => removeTrackFromMyList(activeMyListObj.id, trk.id)
                      })
                    }
                    className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    title="Quitar canción"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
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
