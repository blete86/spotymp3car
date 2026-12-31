import React, { useState, useMemo, useEffect } from 'react';
import {
  ListMusic,
  Play,
  Star,
  Heart,
  ListPlus,
  Edit3,
  Trash2,
  Check,
  X,
  Sparkles,
  PackagePlus,
  ExternalLink,
  Music2,
  Loader2,
  Filter,
  RotateCcw,
  Lock,
  ArrowUpDown
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MyListsPanel({ onBackToSearch }) {
  const {
    config,
    workerFetch,
    propagateResolvedUrl,
    propagateTrackMetadata,
    myListsState,
    activeMyListObj,
    createMyList,
    renameMyList,
    renameTrackInMyList,
    updateTrackMetaInMyList,
    setDefaultMyList,
    setActiveMyListId,
    deleteMyList,
    removeTrackFromMyList,
    clearMyList,
    isFavoriteTrack,
    toggleFavoriteTrack,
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
  const [trkYearDraft, setTrkYearDraft] = useState('');
  const [trkGenreDraft, setTrkGenreDraft] = useState('');

  // Filters: Artist, Year, Genre & Search query
  const [filterArtist, setFilterArtist] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterGenre, setFilterGenre] = useState('all');
  const [filterSearch, setFilterSearch] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [enrichingListMeta, setEnrichingListMeta] = useState(false);

  const [resolvingUrls, setResolvingUrls] = useState(false);

  const tracks = activeMyListObj?.tracks || [];
  const isFavoritas = activeMyListObj?.id === 'mylist-favs';
  const isDefault = activeMyListObj?.id === myListsState.defaultListId;
  const withUrlCount = tracks.filter((t) => Boolean(t.url)).length;

  // Reset filters when switching between lists
  useEffect(() => {
    setFilterArtist('all');
    setFilterYear('all');
    setFilterGenre('all');
    setFilterSearch('');
    setSortBy('default');
  }, [activeMyListObj?.id]);

  // Auto-enrich Year & Genre silently in background for any saved tracks missing metadata!
  useEffect(() => {
    const missingMeta = tracks.filter((t) => !t.metaChecked && (!t.year || !t.genre));
    if (!missingMeta.length) return;
    let cancelled = false;

    (async () => {
      for (let i = 0; i < missingMeta.length; i += 8) {
        if (cancelled) break;
        const slice = missingMeta.slice(i, i + 8).map((t) => ({
        id: t.id,
        spotifyTrackId: t.spotifyTrackId || '',
        title: t.title,
        artist: t.artist
      }));
        try {
          const res = await workerFetch('/api/covers/hydrate', {
          method: 'POST',
          body: JSON.stringify({ tracks: slice })
        });
        if (cancelled) return;
        const metaMap = res.meta || {};
        const byNorm = {};
        for (const item of slice) {
          const nk = `${(item.artist || '').trim().toLowerCase()}::${(item.title || '').trim().toLowerCase()}`;
          byNorm[nk] = { ...(metaMap[item.id] || {}), checked: true };
        }
          if (Object.keys(byNorm).length > 0) {
            propagateTrackMetadata(byNorm);
          }
          await new Promise((r) => setTimeout(r, 240));
        } catch {
          break;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeMyListObj?.id, tracks.length, workerFetch, propagateTrackMetadata]); // eslint-disable-line

  // Compute unique Artists, Years, and Genres present in the active list
  const { uniqueArtists, uniqueYears, uniqueGenres } = useMemo(() => {
    const artSet = new Set();
    const yrSet = new Set();
    const genSet = new Set();

    for (const t of tracks) {
      if (t.artist) {
        String(t.artist)
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean)
          .forEach((a) => artSet.add(a));
      }
      if (t.year) yrSet.add(String(t.year).trim());
      if (t.genre) genSet.add(String(t.genre).trim());
    }

    return {
      uniqueArtists: [...artSet].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
      uniqueYears: [...yrSet].sort((a, b) => b.localeCompare(a)),
      uniqueGenres: [...genSet].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
    };
  }, [tracks]);

  // Filtered tracks according to Artist, Year, Genre & Text query
  const filteredTracks = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    const base = tracks.filter((t) => {
      if (filterArtist !== 'all') {
        const parts = String(t.artist || '')
          .split(',')
          .map((a) => a.trim().toLowerCase());
        if (!parts.includes(filterArtist.toLowerCase())) return false;
      }
      if (filterYear !== 'all' && String(t.year || '').trim() !== filterYear) {
        return false;
      }
      if (filterGenre !== 'all' && String(t.genre || '').trim().toLowerCase() !== filterGenre.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = `${t.title || ''} ${t.artist || ''} ${t.album || ''} ${t.genre || ''} ${t.year || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'default') return base;
    return [...base].sort((a, b) => {
      if (sortBy === 'year-desc') return (b.year || '0000').localeCompare(a.year || '0000');
      if (sortBy === 'year-asc') return (a.year || '9999').localeCompare(b.year || '9999');
      if (sortBy === 'genre-asc') return (a.genre || 'zzz').localeCompare(b.genre || 'zzz', 'es', { sensitivity: 'base' });
      if (sortBy === 'artist-asc') return (a.artist || '').localeCompare(b.artist || '', 'es', { sensitivity: 'base' });
      if (sortBy === 'title-asc') return (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' });
      return 0;
    });
  }, [tracks, filterArtist, filterYear, filterGenre, filterSearch, sortBy]);

  const hasActiveFilters =
    filterArtist !== 'all' || filterYear !== 'all' || filterGenre !== 'all' || Boolean(filterSearch.trim()) || sortBy !== 'default';

  const resetFilters = () => {
    setFilterArtist('all');
    setFilterYear('all');
    setFilterGenre('all');
    setFilterSearch('');
    setSortBy('default');
  };

  const handleManualEnrichListMeta = async () => {
    const missing = tracks.filter((t) => !t.year || !t.genre);
    if (!missing.length) {
      showToast('Todas las canciones de esta lista ya tienen Año y Género.', 'info');
      return;
    }
    setEnrichingListMeta(true);
    try {
      for (let i = 0; i < missing.length; i += 8) {
        const slice = missing.slice(i, i + 8).map((t) => ({
          id: t.id,
          spotifyTrackId: t.spotifyTrackId || '',
          title: t.title,
          artist: t.artist
        }));
        const res = await workerFetch('/api/covers/hydrate', {
          method: 'POST',
          body: JSON.stringify({ tracks: slice })
        });
        const metaMap = res.meta || {};
        const byNorm = {};
        for (const item of slice) {
          if (metaMap[item.id]) {
            byNorm[`${(item.artist || '').trim().toLowerCase()}::${(item.title || '').trim().toLowerCase()}`] = metaMap[item.id];
          }
        }
        if (Object.keys(byNorm).length > 0) propagateTrackMetadata(byNorm);
      }
      showToast('Año y Género completados en tu lista', 'success');
    } catch (err) {
      showToast(`Error consultando metadatos: ${err.message}`, 'error');
    } finally {
      setEnrichingListMeta(false);
    }
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    createMyList(newListName.trim(), false);
    setNewListName('');
    setShowNewInput(false);
  };

  const handlePlayFilteredList = (startIdx = 0) => {
    if (!filteredTracks.length) return;
    setAutoAdvance(true);
    playQueueAt(filteredTracks, startIdx, {
      title: hasActiveFilters
        ? `${activeMyListObj.name} (Filtrada · ${filteredTracks.length} pistas)`
        : activeMyListObj.name,
      subtitle: `Mis Listas · ${filteredTracks.length} canciones`,
      cover: filteredTracks[0]?.cover || ''
    });
  };

  const handleResolveMissingUrls = async () => {
    const missing = filteredTracks.filter((t) => !t.url);
    if (!missing.length) {
      showToast('Todas las canciones visibles ya tienen su URL guardada.', 'info');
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
          propagateResolvedUrl(trk.artist, trk.title, res.bestMatch, res.alternatives || []);
          fixed += 1;
        }
      } catch {}
    }
    setResolvingUrls(false);
    showToast(`Sincronizadas ${fixed} URLs permanentes en "${activeMyListObj.name}"`, 'success');
  };

  const handleSendListToCrate = async () => {
    if (!filteredTracks.length) return;
    const missing = filteredTracks.filter((t) => !t.url);
    if (missing.length > 0) {
      await handleResolveMissingUrls();
    }
    const readyTracks = filteredTracks.filter((t) => t.url);
    if (!readyTracks.length) {
      showToast('Pulsa primero "Guardar URLs faltantes" para enviar a JDownloader.', 'info');
      return;
    }
    requestAddToCrate({
      id: `pkg-${activeMyListObj.id}-${Date.now()}`,
      packageName: hasActiveFilters ? `${activeMyListObj.name} (Selección)` : activeMyListObj.name,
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
      {/* TOP MY LISTS TABS (Permanent 'Favoritas' always first with Heart icon!) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {myListsState.lists.map((lst) => {
            const active = lst.id === activeMyListObj?.id;
            const def = lst.id === myListsState.defaultListId;
            const fav = lst.id === 'mylist-favs';
            return (
              <button
                key={lst.id}
                type="button"
                title={`Abrir la lista "${lst.name}"`}
                onClick={() => {
                  setActiveMyListId(lst.id);
                  setEditingListTitle(false);
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                  active ? 'theme-btn-primary animate-elastic shadow-md' : 'theme-surface opacity-80 hover:opacity-100'
                }`}
              >
                {fav ? (
                  <Heart className="w-3.5 h-3.5 fill-current text-rose-400" />
                ) : (
                  def && <Star className="w-3.5 h-3.5 fill-current" />
                )}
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
              title="Crear una nueva lista personal de reproducción"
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
              <button type="submit" title="Guardar nueva lista personal" className="theme-btn-primary px-3 py-1.5 text-xs">
                Crear
              </button>
              <button
                type="button"
                title="Cancelar creación de lista"
                onClick={() => setShowNewInput(false)}
                className="px-2 py-1.5 text-xs opacity-65"
              >
                ✕
              </button>
            </form>
          )}
        </div>

        {/* List Management Controls ('Favoritas' is permanently protected from deletion or renaming!) */}
        <div className="flex items-center gap-2">
          {!isDefault ? (
            <button
              type="button"
              title="Establecer esta lista como predeterminada al guardar canciones"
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

          {isFavoritas ? (
            <span
              title="Favoritas es una lista permanente del sistema y no se puede borrar"
              className="px-3 py-1.5 rounded-full text-[11px] font-mono theme-surface opacity-75 flex items-center gap-1.5"
            >
              <Lock className="w-3 h-3" /> Lista Fija
            </span>
          ) : (
            <>
              <button
                type="button"
                title="Cambiar el nombre de esta lista personal"
                onClick={() => {
                  setListTitleDraft(activeMyListObj?.name || '');
                  setEditingListTitle(true);
                }}
                className="px-3 py-1.5 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5 opacity-85 hover:opacity-100"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Renombrar</span>
              </button>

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
            </>
          )}
        </div>
      </div>

      {/* ACTIVE LIST HEADER & PLAYBACK / SYNC CONTROLS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          {editingListTitle && !isFavoritas ? (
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
              <button type="submit" title="Guardar nuevo nombre de la lista" className="theme-btn-primary p-2 rounded-xl">
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Cancelar edición del nombre"
                onClick={() => setEditingListTitle(false)}
                className="p-2 rounded-xl theme-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <h2 className="text-2xl font-extrabold flex items-center gap-2.5">
              {isFavoritas ? (
                <Heart className="w-6 h-6 fill-current text-rose-500" />
              ) : (
                <ListMusic className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
              )}
              <span>{activeMyListObj?.name}</span>
            </h2>
          )}
          <p className="text-xs opacity-70 mt-1">
            {hasActiveFilters
              ? `Mostrando ${filteredTracks.length} de ${tracks.length} canciones filtradas`
              : `${tracks.length} canciones`}
            {' • '}
            {withUrlCount} con URL de YouTube guardada
          </p>
        </div>

        {tracks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              title="Iniciar reproducción continua de las canciones de esta lista"
              onClick={() => handlePlayFilteredList(0)}
              disabled={!filteredTracks.length}
              className="theme-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {hasActiveFilters
                  ? `Reproducir Filtradas (${filteredTracks.length})`
                  : 'Reproducción Continua'}
              </span>
            </button>

            {filteredTracks.some((t) => !t.url) && (
              <button
                type="button"
                title="Buscar y guardar permanentemente las URLs de YouTube de las canciones que aún no la tengan"
                onClick={handleResolveMissingUrls}
                disabled={resolvingUrls}
                className="px-4 py-2.5 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5"
              >
                {resolvingUrls ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                )}
                <span>
                  Guardar URLs faltantes ({filteredTracks.filter((t) => !t.url).length})
                </span>
              </button>
            )}

            <button
              type="button"
              title="Enviar las canciones de esta lista a una Bandeja JDownloader"
              onClick={handleSendListToCrate}
              disabled={!filteredTracks.length}
              className="px-4 py-2.5 rounded-full text-xs font-bold theme-surface hover:opacity-100 opacity-90 flex items-center gap-1.5"
            >
              <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>Pasar a Bandeja JD...</span>
            </button>

            <button
              type="button"
              onClick={() =>
                askConfirm({
                  title: `Vaciar canciones de ${activeMyListObj.name}`,
                  message: isFavoritas
                    ? `¿Seguro que quieres vaciar todas las canciones guardadas en "Favoritas"? (La lista Favoritas seguirá existiendo).`
                    : `¿Seguro que quieres quitar todas las canciones de "${activeMyListObj.name}"?`,
                  confirmLabel: 'Sí, vaciar canciones',
                  onConfirm: () => clearMyList(activeMyListObj.id)
                })
              }
              title="Quitar todas las canciones de esta lista (pide confirmación)"
              className="px-3.5 py-2.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar</span>
            </button>
          </div>
        )}
      </div>

      {/* FILTER BAR BY ARTIST, YEAR, GENRE & TEXT */}
      {tracks.length > 0 && (
        <div className="p-3.5 rounded-2xl theme-surface flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold opacity-80 mr-1">
            <Filter className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Filtrar por:</span>
          </div>

          <input
            type="text"
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            placeholder="Título, álbum..."
            className="px-3 py-1.5 rounded-full text-xs theme-elevated focus:outline-none w-36 sm:w-44"
          />

          <select
            value={filterArtist}
            onChange={(e) => setFilterArtist(e.target.value)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated focus:outline-none cursor-pointer max-w-[170px]"
          >
            <option value="all" className="bg-neutral-900 text-white">
              Artista: Todos ({uniqueArtists.length})
            </option>
            {uniqueArtists.map((a) => (
              <option key={a} value={a} className="bg-neutral-900 text-white">
                {a}
              </option>
            ))}
          </select>

          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-neutral-900 text-white">
              Año: Todos ({uniqueYears.length})
            </option>
            {uniqueYears.map((y) => (
              <option key={y} value={y} className="bg-neutral-900 text-white">
                {y}
              </option>
            ))}
          </select>

          <select
            value={filterGenre}
            onChange={(e) => setFilterGenre(e.target.value)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated focus:outline-none cursor-pointer max-w-[170px]"
          >
            <option value="all" className="bg-neutral-900 text-white">
              Género: Todos ({uniqueGenres.length})
            </option>
            {uniqueGenres.map((g) => (
              <option key={g} value={g} className="bg-neutral-900 text-white">
                {g}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full theme-elevated">
            <ArrowUpDown className="w-3.5 h-3.5 opacity-70" style={{ color: 'var(--accent-primary)' }} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent font-semibold focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-neutral-900 text-white">Ordenar: Original</option>
              <option value="year-desc" className="bg-neutral-900 text-white">Año (Más recientes)</option>
              <option value="year-asc" className="bg-neutral-900 text-white">Año (Más antiguos)</option>
              <option value="genre-asc" className="bg-neutral-900 text-white">Género (A → Z)</option>
              <option value="artist-asc" className="bg-neutral-900 text-white">Artista (A → Z)</option>
              <option value="title-asc" className="bg-neutral-900 text-white">Título (A → Z)</option>
            </select>
          </div>

          {tracks.some((t) => !t.metaChecked && (!t.year || !t.genre)) && (
            <button
              type="button"
              title="Completar Año y Género faltantes desde los catálogos musicales"
              onClick={handleManualEnrichListMeta}
              disabled={enrichingListMeta}
              className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated flex items-center gap-1.5 ml-auto"
            >
              {enrichingListMeta ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              ) : (
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              )}
              <span>
                {enrichingListMeta
                  ? 'Completando Año/Género…'
                  : `2º plano Año/Género (${tracks.filter((t) => !t.metaChecked && (!t.year || !t.genre)).length})`}
              </span>
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              title="Restaurar filtros y mostrar todas las canciones"
              onClick={resetFilters}
              className="px-3 py-1.5 rounded-full text-xs font-bold theme-elevated flex items-center gap-1 hover:opacity-100"
              style={{ color: 'var(--accent-primary)' }}
            >
              <RotateCcw className="w-3 h-3" /> Limpiar filtros
            </button>
          )}
        </div>
      )}

      {/* TRACKS IN LIST */}
      {!tracks.length ? (
        <div className="py-16 text-center space-y-4">
          <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center theme-surface">
            {isFavoritas ? (
              <Heart className="w-9 h-9 text-rose-500 opacity-75" />
            ) : (
              <Music2 className="w-9 h-9 opacity-55" style={{ color: 'var(--accent-primary)' }} />
            )}
          </div>
          <h3 className="text-lg font-bold">
            {isFavoritas
              ? 'Aún no tienes canciones en Favoritas'
              : `Tu lista "${activeMyListObj?.name}" está vacía`}
          </h3>
          <p className="text-xs opacity-70 max-w-md mx-auto">
            {isFavoritas
              ? 'Pulsa el icono del corazón ♥ junto a cualquier canción del Buscador o Reproducción para añadirla aquí directamente en 1 clic.'
              : 'Añade canciones, álbumes o playlists desde el Buscador o desde el Historial para filtrarlas por año/género y escucharlas con reproducción continua.'}
          </p>
          <button
            type="button"
            title="Ir al buscador musical para descubrir nuevas canciones"
            onClick={onBackToSearch}
            className="theme-btn-primary px-6 py-3 text-xs inline-flex items-center gap-2"
          >
            <span>Explorar Música</span>
          </button>
        </div>
      ) : !filteredTracks.length ? (
        <div className="py-12 text-center space-y-3">
          <p className="text-sm font-bold">Ninguna canción coincide con los filtros seleccionados.</p>
          <button
            type="button"
            title="Restaurar filtros y mostrar todas las canciones"
              onClick={resetFilters}
            className="theme-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Mostrar las {tracks.length} canciones
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {filteredTracks.map((trk, idx) => {
            const isEditing = editingTrackId === trk.id;
            const favActive = isFavoriteTrack(trk);

            return (
              <div
                key={trk.id}
                className="p-3 rounded-2xl theme-surface flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:opacity-95 transition"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handlePlayFilteredList(idx)}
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
                        updateTrackMetaInMyList(activeMyListObj.id, trk.id, {
                          year: trkYearDraft.trim(),
                          genre: trkGenreDraft.trim()
                        });
                        setEditingTrackId(null);
                      }}
                      className="flex flex-wrap items-center gap-2 flex-1"
                    >
                      <input
                        type="text"
                        placeholder="Artista"
                        value={trkArtistDraft}
                        onChange={(e) => setTrkArtistDraft(e.target.value)}
                        className="w-28 px-2.5 py-1.5 rounded-xl text-xs theme-elevated focus:outline-none"
                      />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Título"
                        value={trkTitleDraft}
                        onChange={(e) => setTrkTitleDraft(e.target.value)}
                        className="flex-1 min-w-[130px] px-2.5 py-1.5 rounded-xl text-xs theme-elevated focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Año"
                        value={trkYearDraft}
                        onChange={(e) => setTrkYearDraft(e.target.value)}
                        className="w-16 px-2.5 py-1.5 rounded-xl text-xs font-mono theme-elevated focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Género"
                        value={trkGenreDraft}
                        onChange={(e) => setTrkGenreDraft(e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-xl text-xs theme-elevated focus:outline-none"
                      />
                      <button type="submit" title="Guardar cambios de artista, título, año y género" className="theme-btn-primary p-1.5 rounded-xl">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Cancelar edición de la canción"
                        onClick={() => setEditingTrackId(null)}
                        className="p-1.5 rounded-xl theme-elevated"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{trk.title}</p>
                      <div className="text-xs opacity-70 truncate flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span className="truncate">
                          {trk.artist || 'Artista'} {trk.album ? `• ${trk.album}` : ''}
                        </span>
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
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-12 sm:ml-0">
                  {trk.url ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400">
                      ● URL Lista
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono opacity-60 theme-elevated">
                      Auto-URL al sonar
                    </span>
                  )}

                  {!isFavoritas && (
                    <button
                      type="button"
                      onClick={() => toggleFavoriteTrack(trk)}
                      title={favActive ? 'Quitar de Favoritas' : 'Añadir directo a Favoritas'}
                      className="p-2 rounded-full hover:bg-white/10 transition"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${favActive ? 'fill-current text-rose-500 animate-liquid' : 'opacity-65 hover:opacity-100'}`}
                        style={favActive ? { color: 'var(--accent-primary)' } : undefined}
                      />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setTrkArtistDraft(trk.artist || '');
                      setTrkTitleDraft(trk.title || '');
                      setTrkYearDraft(trk.year || '');
                      setTrkGenreDraft(trk.genre || '');
                      setEditingTrackId(trk.id);
                    }}
                    title="Editar título, artista, año o género"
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
