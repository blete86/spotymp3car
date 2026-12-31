import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Play,
  CheckSquare,
  Square,
  Heart,
  Sparkles,
  Send,
  FileDown,
  Copy,
  PackagePlus,
  ListPlus,
  Loader2,
  PauseCircle,
  PlayCircle,
  ExternalLink,
  ChevronDown,
  Filter,
  Disc3,
  AlertTriangle,
  User,
  ArrowUpDown,
  RotateCcw,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { useApp, isNoisyBonusTrack } from '../context/AppContext';
import { getThemeMeta } from '../utils/themes';
import {
  sendClickNLoad2,
  buildCrawljobContent,
  triggerDownload,
  generateRSDFContent,
  sanitizeFilename
} from '../utils/jdownloader';

export default function TrackList() {
  const {
    theme,
    config,
    setConfig,
    workerFetch,
    propagateResolvedUrl,
    propagateTrackMetadata,
    currentCollection,
    setCurrentCollection,
    artistView,
    loadingCollection,
    requestAddToCrate,
    requestAddToMyList,
    isFavoriteTrack,
    toggleFavoriteTrack,
    updateHistoryStatus,
    recordHistory,
    playQueueAt,
    showToast
  } = useApp();

  const meta = getThemeMeta(theme);
  const isFluidTheme = meta.layout !== 'classic';


  const [matchingActive, setMatchingActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [openAltId, setOpenAltId] = useState(null);
  const [containerFormat, setContainerFormat] = useState('crawljob');
  const [tlArtistFilter, setTlArtistFilter] = useState('all');
  const [tlYearFilter, setTlYearFilter] = useState('all');
  const [tlGenreFilter, setTlGenreFilter] = useState('all');
  const [tlSortBy, setTlSortBy] = useState('default'); // 'default' | 'year-desc' | 'year-asc' | 'genre-asc' | 'title-asc'
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [showTruncatedDetail, setShowTruncatedDetail] = useState(false);
  const [enrichingMeta, setEnrichingMeta] = useState(false);

  useEffect(() => {
    setTlArtistFilter('all');
    setTlYearFilter('all');
    setTlGenreFilter('all');
    setTlSortBy('default');
    setShowTruncatedDetail(false);
  }, [currentCollection?.id]);
  const pauseRef = useRef(false);
  const tracks = currentCollection?.tracks || [];

  const { uniqueTlArtists, uniqueTlYears, uniqueTlGenres, missingMetaCount } = useMemo(() => {
    const aSet = new Set();
    const ySet = new Set();
    const gSet = new Set();
    let missing = 0;
    for (const t of tracks) {
      if (!t.metaChecked && (!t.year || !t.genre)) missing += 1;
      if (t.artist) {
        String(t.artist)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((a) => aSet.add(a));
      }
      if (t.year) ySet.add(String(t.year).trim());
      if (t.genre) gSet.add(String(t.genre).trim());
    }
    return {
      uniqueTlArtists: [...aSet].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
      uniqueTlYears: [...ySet].sort((a, b) => b.localeCompare(a)),
      uniqueTlGenres: [...gSet].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
      missingMetaCount: missing
    };
  }, [tracks]);

  const visibleTracks = useMemo(() => {
    const filtered = tracks.filter((t) => {
      if (tlArtistFilter !== 'all') {
        const parts = String(t.artist || '')
          .split(',')
          .map((s) => s.trim().toLowerCase());
        if (!parts.includes(tlArtistFilter.toLowerCase())) return false;
      }
      if (tlYearFilter !== 'all' && String(t.year || '').trim() !== tlYearFilter) return false;
      if (
        tlGenreFilter !== 'all' &&
        String(t.genre || '').trim().toLowerCase() !== tlGenreFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    if (tlSortBy === 'default') return filtered;
    return [...filtered].sort((a, b) => {
      if (tlSortBy === 'year-desc') {
        return (b.year || '0000').localeCompare(a.year || '0000') || (a.trackNumber || 0) - (b.trackNumber || 0);
      }
      if (tlSortBy === 'year-asc') {
        return (a.year || '9999').localeCompare(b.year || '9999') || (a.trackNumber || 0) - (b.trackNumber || 0);
      }
      if (tlSortBy === 'genre-asc') {
        return (a.genre || 'zzz').localeCompare(b.genre || 'zzz', 'es', { sensitivity: 'base' });
      }
      if (tlSortBy === 'title-asc') {
        return (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' });
      }
      return 0;
    });
  }, [tracks, tlArtistFilter, tlYearFilter, tlGenreFilter, tlSortBy]);

  if (loadingCollection) {
    return (
      <div className="space-y-6 py-4 animate-reveal">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6">
          <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-3xl skeleton-shimmer shrink-0" />
          <div className="space-y-3 flex-1 w-full">
            <div className="h-4 w-28 rounded-full skeleton-shimmer" />
            <div className="h-9 w-2/3 rounded-xl skeleton-shimmer" />
            <div className="h-4 w-1/3 rounded-lg skeleton-shimmer" />
          </div>
        </div>
        <div className="space-y-2.5 pt-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-14 w-full rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (!currentCollection) {
    return null;
  }

  const selectedTracks = tracks.filter((t) => t.selected);
  const matchedSelectedTracks = selectedTracks.filter((t) => t.ytMatch?.url);

  const hasTlFilters =
    tlArtistFilter !== 'all' || tlYearFilter !== 'all' || tlGenreFilter !== 'all' || tlSortBy !== 'default';

  const handleForceEnrichMeta = async () => {
    const missing = tracks.filter((t) => !t.year || !t.genre);
    if (!missing.length) return;
    setEnrichingMeta(true);
    try {
      const BATCH = 8;
      for (let i = 0; i < missing.length; i += BATCH) {
        const slice = missing.slice(i, i + BATCH).map((t) => ({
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
            byNorm[`${(item.artist || '').trim().toLowerCase()}::${(item.title || '').trim().toLowerCase()}`] = {
              ...(metaMap[item.id] || {}),
              checked: true
            };
          }
        }
        if (Object.keys(byNorm).length > 0) {
          propagateTrackMetadata(byNorm);
        }
      }
      showToast('Metadatos de Año y Género actualizados', 'success');
    } catch (err) {
      showToast(`No se pudieron completar algunos metadatos: ${err.message}`, 'error');
    } finally {
      setEnrichingMeta(false);
    }
  };

    const packageName =
    currentCollection.artist &&
    currentCollection.artist !== 'Spotify Playlist' &&
    currentCollection.artist !== currentCollection.title
      ? `${currentCollection.artist} - ${currentCollection.title}${
          currentCollection.year ? ` (${currentCollection.year})` : ''
        }`
      : currentCollection.title;

  const toggleTrack = (id) => {
    setCurrentCollection((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === id ? { ...t, selected: !t.selected } : t))
    }));
  };

  const toggleAll = () => {
    const allSelected = tracks.every((t) => t.selected);
    setCurrentCollection((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => ({ ...t, selected: !allSelected }))
    }));
  };

  const toggleCleanStudioFilter = () => {
    const nextVal = !config.cleanStudioFilter;
    setConfig((c) => ({ ...c, cleanStudioFilter: nextVal }));
    setCurrentCollection((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => {
        const noisy = isNoisyBonusTrack(t.title);
        return {
          ...t,
          noisyFlag: noisy,
          selected: nextVal && noisy ? false : t.selected
        };
      })
    }));
    showToast(
      nextVal
        ? 'Filtro CD Estudio activado: desmarcados tracks Live/Commentary extra'
        : 'Filtro CD Estudio desactivado',
      'info'
    );
  };

  const runSmartMatch = async (onlyUnmatched = false) => {
    const targets = tracks.filter((t) => t.selected && (!onlyUnmatched || !t.ytMatch?.url));
    if (onlyUnmatched && !targets.length && selectedTracks.length > 0) {
      showToast('Todas las canciones seleccionadas ya tienen su enlace de YouTube listo.', 'success');
      return tracks;
    }
    if (!targets.length) {
      return tracks;
    }

    setMatchingActive(true);
    setPaused(false);
    pauseRef.current = false;
    setProgress({ done: 0, total: targets.length });

    let completed = 0;
    const CONCURRENCY = 3;
    const updatedMap = new Map();

    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      while (pauseRef.current) {
        await new Promise((r) => setTimeout(r, 300));
      }

      const chunk = targets.slice(i, i + CONCURRENCY);
      const chunkIds = new Set(chunk.map((c) => c.id));
      setCurrentCollection((prev) =>
        prev
          ? {
              ...prev,
              tracks: prev.tracks.map((t) => (chunkIds.has(t.id) ? { ...t, matchStatus: 'matching' } : t))
            }
          : prev
      );

      await Promise.all(
        chunk.map(async (trk) => {
          try {
            const res = await workerFetch('/api/youtube/match', {
              method: 'POST',
              body: JSON.stringify({
                title: trk.title,
                artist: trk.artist,
                album: trk.album,
                durationMs: trk.durationMs,
                preferMode: config.preferMode
              })
            });

            if (res.bestMatch) {
              propagateResolvedUrl(trk.artist, trk.title, res.bestMatch, res.alternatives || []);
            }

            const matchObj = {
              ytMatch: res.bestMatch || null,
              alternatives: res.alternatives || [],
              matchStatus: res.bestMatch ? 'matched' : 'error'
            };
            updatedMap.set(trk.id, matchObj);

            setCurrentCollection((prev) =>
              prev
                ? {
                    ...prev,
                    tracks: prev.tracks.map((t) => (t.id === trk.id ? { ...t, ...matchObj } : t))
                  }
                : prev
            );
          } catch {
            updatedMap.set(trk.id, { matchStatus: 'error' });
            setCurrentCollection((prev) =>
              prev
                ? {
                    ...prev,
                    tracks: prev.tracks.map((t) =>
                      t.id === trk.id ? { ...t, matchStatus: 'error' } : t
                    )
                  }
                : prev
            );
          } finally {
            completed += 1;
            setProgress({ done: completed, total: targets.length });
          }
        })
      );
    }

    setMatchingActive(false);
    const mergedTracks = tracks.map((t) => (updatedMap.has(t.id) ? { ...t, ...updatedMap.get(t.id) } : t));

    // Also persist updated rawCollection with matched URLs in history so it never loses resolved URLs!
    recordHistory({
      id: currentCollection.id,
      title: packageName,
      subtitle: `${mergedTracks.length} pistas (${currentCollection.sourceType})`,
      cover: currentCollection.cover,
      trackCount: mergedTracks.length,
      payload: {
        id: currentCollection.id,
        packageName,
        cover: currentCollection.cover,
        rawCollection: { ...currentCollection, tracks: mergedTracks }
      }
    });

    showToast(`Smart Match completado (${completed} pistas procesadas)`, 'success');
    return mergedTracks;
  };

  const handleSwapAlternative = (trackId, altItem) => {
    setCurrentCollection((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => {
        if (t.id === trackId) {
          propagateResolvedUrl(t.artist, t.title, altItem);
          return { ...t, ytMatch: altItem };
        }
        return t;
      })
    }));
    setOpenAltId(null);
  };

  const buildPackageFromList = (trackArray) => {
    const valid = trackArray.filter((t) => t.selected && t.ytMatch?.url);
    return {
      id: currentCollection.id,
      packageName,
      cover: currentCollection.cover,
      tracks: valid.map((t, idx) => ({
        trackNumber: t.trackNumber || idx + 1,
        title: t.title,
        artist: t.artist,
        durationMs: t.durationMs,
        url: t.ytMatch.url,
        videoId: t.ytMatch.videoId
      }))
    };
  };

  const handleAddToCrate = async () => {
    if (!selectedTracks.length) {
      showToast('Marca al menos una canción de la lista.', 'error');
      return;
    }
    let sourceTracks = tracks;
    if (selectedTracks.some((t) => !t.ytMatch?.url)) {
      showToast('Buscando enlaces de YouTube antes de elegir bandeja...', 'info');
      sourceTracks = await runSmartMatch(true);
    }
    const pkg = buildPackageFromList(sourceTracks);
    if (!pkg.tracks.length) {
      showToast('No se encontraron enlaces de YouTube válidos para añadir.', 'error');
      return;
    }
    requestAddToCrate(pkg);
  };

  const handleSaveToMyLists = () => {
    if (!selectedTracks.length) {
      showToast('Marca al menos una canción para guardar en Mis Listas.', 'error');
      return;
    }
    const normalized = selectedTracks.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: t.album || currentCollection.title,
      year: t.year || currentCollection.year || '',
      genre: t.genre || currentCollection.genre || '',
      cover: t.cover || currentCollection.cover,
      durationMs: t.durationMs,
      url: t.ytMatch?.url || '',
      videoId: t.ytMatch?.videoId || '',
      ytTitle: t.ytMatch?.title || ''
    }));
    requestAddToMyList(normalized, packageName);
  };

  const sessionMetaInfo = {
    title: packageName,
    subtitle: `${currentCollection.sourceType} · ${tracks.length} pistas`,
    cover: artistView?.artist?.picture || currentCollection.cover || ''
  };

  const buildPlayableQueue = () =>
    selectedTracks.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: t.album || currentCollection.title,
      year: t.year || currentCollection.year || '',
      genre: t.genre || currentCollection.genre || '',
      cover: t.cover || currentCollection.cover,
      durationMs: t.durationMs,
      url: t.ytMatch?.url || '',
      videoId: t.ytMatch?.videoId || '',
      ytTitle: t.ytMatch?.title || ''
    }));

  const handlePlayAllSelected = () => {
    const q = buildPlayableQueue();
    if (!q.length) {
      showToast('Marca al menos una canción para reproducir.', 'error');
      return;
    }
    playQueueAt(q, 0, sessionMetaInfo);
  };

  const handlePlayTrackInContext = (trk) => {
    const allList = tracks.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: t.album || currentCollection.title,
      year: t.year || currentCollection.year || '',
      genre: t.genre || currentCollection.genre || '',
      cover: t.cover || currentCollection.cover,
      durationMs: t.durationMs,
      url: t.ytMatch?.url || '',
      videoId: t.ytMatch?.videoId || '',
      ytTitle: t.ytMatch?.title || ''
    }));
    const idx = allList.findIndex((x) => x.id === trk.id);
    playQueueAt(allList, Math.max(0, idx), sessionMetaInfo);
  };

  const handleDirectCNL2 = async () => {
    let sourceTracks = tracks;
    if (!matchedSelectedTracks.length) {
      sourceTracks = await runSmartMatch(true);
    }
    const pkg = buildPackageFromList(sourceTracks);
    if (!pkg.tracks.length) return;

    try {
      const count = await sendClickNLoad2([pkg]);
      recordHistory({
        id: currentCollection.id,
        title: packageName,
        subtitle: `${count} enlaces enviados directo a JDownloader (CNL2)`,
        cover: currentCollection.cover,
        trackCount: count,
        status: 'sent',
        payload: { ...pkg, rawCollection: currentCollection }
      });
      updateHistoryStatus(currentCollection.id, 'sent');
      showToast(`Enviadas ${count} pistas a JDownloader (127.0.0.1:9666)`, 'success');
    } catch (err) {
      showToast(`No se pudo contactar con JDownloader local: ${err.message}`, 'error');
    }
  };

  const handleDownloadContainer = async () => {
    let sourceTracks = tracks;
    if (!matchedSelectedTracks.length) {
      sourceTracks = await runSmartMatch(true);
    }
    const pkg = buildPackageFromList(sourceTracks);
    if (!pkg.tracks.length) return;

    const cleanFile = sanitizeFilename(packageName) || 'SonarSync_Album';
    if (containerFormat === 'crawljob') {
      const content = buildCrawljobContent([pkg], {
        autoStart: config.autoStartJD,
        numberedSubpackages: config.numberedSubpackages
      });
      triggerDownload(content, `${cleanFile}.crawljob`);
      showToast(`Descargado ${cleanFile}.crawljob`, 'success');
    } else {
      const urls = pkg.tracks.map((t) => t.url);
      const rsdf = generateRSDFContent(urls);
      triggerDownload(rsdf, `${cleanFile}.rsdf`, 'application/octet-stream');
      showToast(`Descargado contenedor cifrado ${cleanFile}.rsdf`, 'success');
    }
    updateHistoryStatus(currentCollection.id, 'sent');
  };

  const handleCopyLinks = async () => {
    let sourceTracks = tracks;
    if (!matchedSelectedTracks.length) {
      sourceTracks = await runSmartMatch(true);
    }
    const pkg = buildPackageFromList(sourceTracks);
    if (!pkg.tracks.length) return;

    const urls = pkg.tracks.map((t) => t.url).join('\n');
    await navigator.clipboard.writeText(urls);
    updateHistoryStatus(currentCollection.id, 'sent');
    showToast(`${pkg.tracks.length} enlaces copiados al portapapeles`, 'success');
  };

  const formatDuration = (ms) => {
    if (!ms) return '--:--';
    const sec = Math.round(ms / 1000);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };

  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className={`${isFluidTheme ? 'space-y-7' : 'theme-card p-5 sm:p-7 space-y-6'} animate-reveal`}>
      {/* UNIFIED HERO HEADER (Playlist Rounded-Square OR Artist Same-Size Circle `PERFIL DE ARTISTA` matching user mockup!) */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b"
        style={{ borderColor: 'var(--border-color)' }}
      >
        {(() => {
          const isArtistProfile = Boolean(currentCollection.isArtistPrimaryPlaylist);
          const displayCover = isArtistProfile
            ? artistView?.artist?.picture || currentCollection.cover
            : currentCollection.cover;
          const badgeText = isArtistProfile
            ? 'PERFIL DE ARTISTA'
            : currentCollection.sourceType;
          const displayTitle = isArtistProfile
            ? artistView?.artist?.name || currentCollection.artist || currentCollection.title
            : currentCollection.title;
          const discCount = artistView?.albums?.length || 0;
          const artistSubtitle = artistView?.needsDiscographyHydration
            ? `${tracks.length} éxitos en PlayList • Cargando discografía…`
            : `${tracks.length} éxitos en PlayList • ${discCount} publicaciones en discografía`;

          const imageShapeClass = isArtistProfile
            ? 'rounded-full'
            : meta.layout === 'poster'
            ? 'rounded-none'
            : 'rounded-3xl';

          return (
            <div className="flex flex-col sm:flex-row sm:items-center gap-6 min-w-0 flex-1">
              {displayCover ? (
                <img
                  src={displayCover}
                  alt={displayTitle}
                  fetchPriority="high"
                  decoding="async"
                  className={`w-36 h-36 sm:w-48 sm:h-48 object-cover shadow-2xl shrink-0 transition-transform duration-500 hover:scale-[1.02] ${imageShapeClass}`}
                />
              ) : (
                <div
                  className={`w-36 h-36 sm:w-48 sm:h-48 theme-surface flex items-center justify-center shrink-0 ${imageShapeClass}`}
                >
                  {isArtistProfile ? (
                    <User className="w-16 h-16 opacity-40" />
                  ) : (
                    <Disc3 className="w-16 h-16 opacity-40" />
                  )}
                </div>
              )}

              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-[11px] font-mono font-bold uppercase px-3 py-1 rounded-full theme-elevated tracking-wider"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {badgeText}
                  </span>
                  {!isArtistProfile && currentCollection.year && (
                    <span className="text-xs font-mono opacity-75">• {currentCollection.year}</span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight break-words">
                  {displayTitle}
                </h2>

                {isArtistProfile ? (
                  <p className="text-sm sm:text-base font-medium opacity-80">
                    {artistSubtitle}
                  </p>
                ) : (
                  currentCollection.artist &&
                  currentCollection.artist !== currentCollection.title && (
                    <p className="text-base sm:text-lg font-semibold opacity-85">
                      {currentCollection.artist}
                    </p>
                  )
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <p className="text-xs opacity-65">
                    {selectedTracks.length} de {tracks.length} canciones seleccionadas •{' '}
                    {matchedSelectedTracks.length} con URL de YouTube lista
                  </p>

                  {currentCollection.truncatedNote && (
                    <div className="relative inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => setShowTruncatedDetail((v) => !v)}
                        title="Ver aviso sobre el límite público de 100 pistas en Spotify"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-bold transition-all active:scale-95"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{showTruncatedDetail ? 'Ocultar' : 'Ver más'}</span>
                      </button>

                      {showTruncatedDetail && (
                        <div
                          style={{ transformOrigin: 'top left' }}
                          className="absolute left-0 top-full mt-2 w-72 sm:w-96 p-3.5 rounded-2xl bg-neutral-950/95 backdrop-blur-xl border border-amber-500/40 text-amber-200 text-xs leading-relaxed shadow-2xl z-30 animate-menu-origin"
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                              <span>{currentCollection.truncatedNote}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowTruncatedDetail(false)}
                              title="Cerrar aviso"
                              className="p-1 rounded-full hover:bg-white/10 text-amber-300/80 hover:text-amber-200 shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* RIGHT 2x2 ACTION BUTTONS GRID (Escuchar + Buscar Enlaces YouTube / A Mis Listas... + A Bandeja JD...) */}
        <div className="flex flex-col gap-2.5 shrink-0 self-start lg:self-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePlayAllSelected}
              disabled={!selectedTracks.length}
              title="Reproducir todas las canciones seleccionadas en el reproductor"
              className="px-4 py-3 rounded-full text-xs font-bold theme-elevated hover:scale-[1.02] flex items-center gap-1.5 transition"
            >
              <Play className="w-4 h-4 fill-current" style={{ color: 'var(--accent-primary)' }} />
              <span>Escuchar ({selectedTracks.length})</span>
            </button>

            {!matchingActive ? (
              <button
                type="button"
                onClick={() => runSmartMatch(true)}
                disabled={!selectedTracks.length}
                title="Buscar automáticamente los enlaces de audio/vídeo en YouTube para las pistas seleccionadas"
                className="theme-btn-primary px-5 py-3 text-xs sm:text-sm flex items-center gap-2 shadow-xl"
              >
                <Sparkles className="w-4 h-4" />
                <span>Buscar Enlaces YouTube</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <div className="relative overflow-hidden h-11 w-52 rounded-full theme-surface flex items-center justify-center text-xs font-bold shadow-inner">
                  <div
                    className="absolute inset-y-0 left-0 transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: 'var(--accent-primary)',
                      opacity: 0.32
                    }}
                  />
                  <div className="relative z-10 flex items-center gap-2 font-mono">
                    <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                    <span>
                      {progress.done}/{progress.total} ({pct}%)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    pauseRef.current = !pauseRef.current;
                    setPaused(pauseRef.current);
                  }}
                  title={paused ? 'Reanudar búsqueda de enlaces en YouTube' : 'Pausar temporalmente la búsqueda de enlaces'}
                  className="px-3 py-2.5 rounded-full text-xs font-bold theme-surface flex items-center gap-1"
                >
                  {paused ? (
                    <>
                      <PlayCircle className="w-4 h-4 text-emerald-400" /> Reanudar
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-4 h-4 text-amber-400" /> Pausar
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveToMyLists}
              disabled={!selectedTracks.length}
              title="Guardar las canciones seleccionadas en una de tus listas personales (Mis Listas)"
              className="px-4 py-2.5 rounded-full text-xs font-bold theme-surface hover:opacity-100 opacity-90 flex items-center gap-1.5 transition"
            >
              <ListPlus className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
              <span>A Mis Listas...</span>
            </button>

            <button
              type="button"
              onClick={handleAddToCrate}
              disabled={matchingActive || !selectedTracks.length}
              title="Enviar las canciones seleccionadas a una Bandeja JDownloader para descargar"
              className="px-4 py-2.5 rounded-full text-xs font-bold theme-elevated hover:scale-[1.02] disabled:opacity-40 flex items-center gap-1.5 transition"
            >
              <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>A Bandeja JD...</span>
            </button>
          </div>
        </div>
      </div>



      {/* ACTION RIBBON */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAll}
            title={
              tracks.every((t) => t.selected)
                ? 'Desmarcar todas las canciones de la lista'
                : 'Seleccionar todas las canciones de la lista'
            }
            className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5"
          >
            {tracks.every((t) => t.selected) ? (
              <CheckSquare className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            ) : (
              <Square className="w-3.5 h-3.5 opacity-60" />
            )}
            <span>Seleccionar todo</span>
          </button>

          <button
            type="button"
            onClick={toggleCleanStudioFilter}
            title="Desmarca automáticamente pistas en vivo, comentarios o versiones extra para dejar la edición limpia de estudio"
            className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
              config.cleanStudioFilter ? 'theme-elevated' : 'theme-surface opacity-70 hover:opacity-100'
            }`}
          >
            <Filter className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Edición Limpia CD</span>
          </button>

          {/* ICON-ONLY FILTER & SORT TOGGLE BUTTON (Right next to Edición Limpia CD!) */}
          {tracks.length > 1 && (
            <button
              type="button"
              onClick={() => setShowFilterBar((s) => !s)}
              title={
                showFilterBar
                  ? 'Ocultar barra de filtros y ordenación (Artista, Año, Género)'
                  : 'Mostrar filtros y ordenación por Artista, Año y Género'
              }
              aria-label="Mostrar u ocultar filtros"
              className={`relative p-2.5 rounded-full transition-all active:scale-95 ${
                showFilterBar || hasTlFilters
                  ? 'theme-btn-primary animate-elastic shadow-md'
                  : 'theme-surface opacity-80 hover:opacity-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {hasTlFilters && !showFilterBar && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-black" />
              )}
            </button>
          )}

          {missingMetaCount > 0 && !showFilterBar && (
            <span
              className="px-2.5 py-1.5 rounded-full text-[10px] font-mono theme-surface flex items-center gap-1.5 opacity-75"
              title="Completando automáticamente Año y Género en segundo plano sin ralentizar la carga"
            >
              <Loader2 className="w-3 h-3 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              <span>Año/Género {tracks.length - missingMetaCount}/{tracks.length}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDirectCNL2}
            disabled={matchingActive || !selectedTracks.length}
            title="Enviar enlaces directamente a JDownloader 2 abierto en este equipo (puerto local 9666)"
            className="theme-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Enviar a JDownloader</span>
          </button>

          <div className="inline-flex rounded-full overflow-hidden theme-surface">
            <button
              type="button"
              onClick={handleDownloadContainer}
              disabled={matchingActive || !selectedTracks.length}
              title={`Descargar archivo contenedor .${containerFormat} listo para importar en JDownloader 2`}
              className="px-3.5 py-2 text-xs font-semibold hover:bg-white/5 disabled:opacity-40 flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Contenedor .{containerFormat}</span>
            </button>
            <select
              value={containerFormat}
              onChange={(e) => setContainerFormat(e.target.value)}
              title="Elegir formato del archivo contenedor para JDownloader (.crawljob o .rsdf)"
              className="px-2 py-2 text-[11px] font-mono bg-transparent focus:outline-none border-l cursor-pointer"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <option value="crawljob" className="bg-neutral-900 text-white">.crawljob (FolderWatch)</option>
              <option value="rsdf" className="bg-neutral-900 text-white">.rsdf (Contenedor JD)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleCopyLinks}
            disabled={matchingActive || !selectedTracks.length}
            title="Copiar todas las URLs de YouTube seleccionadas al portapapeles"
            className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-95 disabled:opacity-40 flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar URLs</span>
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE FILTER & SORT BAR BY ARTIST, YEAR & GENRE IN TRACKLIST */}
      {tracks.length > 1 && showFilterBar && (
        <div className="p-3 rounded-2xl theme-surface flex flex-wrap items-center justify-between gap-2.5 text-xs animate-reveal">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold opacity-75 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Filtrar / Ordenar:</span>
            </span>

            {uniqueTlArtists.length > 1 && (
              <select
                value={tlArtistFilter}
                onChange={(e) => setTlArtistFilter(e.target.value)}
                title="Filtrar canciones por artista" 
                className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated focus:outline-none cursor-pointer max-w-[165px]"
              >
                <option value="all" className="bg-neutral-900 text-white">
                  Artista: Todos ({uniqueTlArtists.length})
                </option>
                {uniqueTlArtists.map((a) => (
                  <option key={a} value={a} className="bg-neutral-900 text-white">
                    {a}
                  </option>
                ))}
              </select>
            )}

            <select
              value={tlYearFilter}
              onChange={(e) => setTlYearFilter(e.target.value)}
              title="Filtrar canciones por año de lanzamiento" 
              className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-neutral-900 text-white">
                Año: Todos ({uniqueTlYears.length})
              </option>
              {uniqueTlYears.map((y) => (
                <option key={y} value={y} className="bg-neutral-900 text-white">
                  {y}
                </option>
              ))}
            </select>

            <select
              value={tlGenreFilter}
              onChange={(e) => setTlGenreFilter(e.target.value)}
              title="Filtrar canciones por género musical" 
              className="px-3 py-1.5 rounded-full text-xs font-semibold theme-elevated focus:outline-none cursor-pointer max-w-[165px]"
            >
              <option value="all" className="bg-neutral-900 text-white">
                Género: Todos ({uniqueTlGenres.length})
              </option>
              {uniqueTlGenres.map((g) => (
                <option key={g} value={g} className="bg-neutral-900 text-white">
                  {g}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full theme-elevated">
              <ArrowUpDown className="w-3.5 h-3.5 opacity-70" style={{ color: 'var(--accent-primary)' }} />
              <select
                value={tlSortBy}
                onChange={(e) => setTlSortBy(e.target.value)}
                title="Ordenar listado de canciones" 
                className="bg-transparent font-semibold focus:outline-none cursor-pointer"
              >
                <option value="default" className="bg-neutral-900 text-white">Orden original</option>
                <option value="year-desc" className="bg-neutral-900 text-white">Año (Más recientes)</option>
                <option value="year-asc" className="bg-neutral-900 text-white">Año (Más antiguos)</option>
                <option value="genre-asc" className="bg-neutral-900 text-white">Género (A → Z)</option>
                <option value="title-asc" className="bg-neutral-900 text-white">Título (A → Z)</option>
              </select>
            </div>

            {hasTlFilters && (
              <button
                type="button"
                onClick={() => {
                  setTlArtistFilter('all');
                  setTlYearFilter('all');
                  setTlGenreFilter('all');
                  setTlSortBy('default');
                }}
                title="Restaurar filtros y orden original"
                aria-label="Restaurar filtros"
                className="p-2 rounded-full theme-elevated hover:scale-110 active:scale-95 transition flex items-center justify-center animate-elastic"
                style={{ color: 'var(--accent-primary)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {missingMetaCount > 0 && (
            <span
              className="px-3 py-1.5 rounded-full text-[11px] font-mono theme-elevated flex items-center gap-1.5 opacity-80"
              title="Completando automáticamente Año y Género en segundo plano sin ralentizar la app"
            >
              <Loader2 className="w-3 h-3 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              <span>2º plano Año/Género ({tracks.length - missingMetaCount}/{tracks.length})</span>
            </span>
          )}
        </div>
      )}

      {/* TRACKLIST ROWS */}
      <div className="space-y-1">
        {visibleTracks.map((trk, idx) => (
          <div
            key={trk.id}
            className={`velocity-row group py-3 px-3 transition flex flex-col gap-2 ${
              meta.layout === 'poster'
                ? 'border-b rounded-none'
                : 'rounded-2xl hover:bg-white/[0.04]'
            } ${trk.selected ? '' : 'opacity-45'}`}
            style={meta.layout === 'poster' ? { borderColor: 'var(--border-color)' } : undefined}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => toggleTrack(trk.id)}
                  title={trk.selected ? 'Desmarcar canción' : 'Seleccionar canción'}
                  className="shrink-0 focus:outline-none"
                >
                  {trk.selected ? (
                    <CheckSquare
                      key="on"
                      className="w-4 h-4 sm:w-5 sm:h-5 animate-elastic"
                      style={{ color: 'var(--accent-primary)' }}
                    />
                  ) : (
                    <Square className="w-4 h-4 sm:w-5 sm:h-5 opacity-50 hover:opacity-85 transition" />
                  )}
                </button>

                <span className="w-7 text-xs font-mono opacity-50 shrink-0">
                  #{String(trk.trackNumber || idx + 1).padStart(2, '0')}
                </span>

                {(trk.cover || currentCollection.cover) ? (
                  <img
                    src={trk.cover || currentCollection.cover}
                    alt={trk.title}
                    loading="lazy"
                    decoding="async"
                    className="w-11 h-11 rounded-lg object-cover shrink-0 hidden sm:block shadow transition-opacity duration-300"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg theme-surface items-center justify-center shrink-0 hidden sm:flex">
                    <Disc3 className="w-5 h-5 opacity-45" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold truncate">{trk.title}</p>
                    {trk.noisyFlag && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 shrink-0">
                        Extra/Live
                      </span>
                    )}
                  </div>
                  <p className="text-xs opacity-65 truncate flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{trk.artist}</span>
                    <span>•</span>
                    <span className="font-mono">{formatDuration(trk.durationMs)}</span>
                    {trk.year && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-mono theme-surface opacity-90">
                        {trk.year}
                      </span>
                    )}
                    {trk.genre && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] theme-surface opacity-85">
                        {trk.genre}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Right Actions: Always allow immediate Play (auto-resolves if needed) + Save to Mis Listas */}
              <div className="flex items-center gap-1.5 shrink-0 ml-10 sm:ml-0">
                {trk.matchStatus === 'matching' && (
                  <span className="text-xs font-mono flex items-center gap-1.5 opacity-75">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                    <span>Sincronizando...</span>
                  </span>
                )}

                {trk.ytMatch && (
                  <>
                    <div className="hidden lg:flex flex-col items-end max-w-[240px]">
                      <span className="text-xs truncate w-full text-right font-medium">
                        {trk.ytMatch.title}
                      </span>
                      <span className="text-[10px] opacity-60 truncate">
                        {trk.ytMatch.channel} {trk.ytMatch.durationText ? `(${trk.ytMatch.durationText})` : ''}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono ${
                        trk.ytMatch.precision === 'exact'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : trk.ytMatch.precision === 'close'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-sky-500/15 text-sky-400'
                      }`}
                    >
                      {trk.ytMatch.precision === 'exact'
                        ? '● Exacto CD'
                        : trk.ytMatch.precision === 'close'
                        ? '● Aprox'
                        : '● Match'}
                    </span>
                  </>
                )}

                {/* Play in Global Deck (auto-fetches & saves URL right onto the song if not matched yet!) */}
                <button
                  type="button"
                  onClick={() => handlePlayTrackInContext(trk)}
                  title="Reproducir canción"
                  className="p-2 rounded-full theme-surface hover:scale-110 transition"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                </button>

                {/* Direct 1-Click Heart -> Permanent 'Favoritas' List! */}
                {(() => {
                  const favActive = isFavoriteTrack(trk);
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        toggleFavoriteTrack({
                          id: trk.id,
                          title: trk.title,
                          artist: trk.artist,
                          album: trk.album || currentCollection.title,
                          year: trk.year || currentCollection.year || '',
                          genre: trk.genre || currentCollection.genre || '',
                          cover: trk.cover || currentCollection.cover,
                          durationMs: trk.durationMs,
                          url: trk.ytMatch?.url || '',
                          videoId: trk.ytMatch?.videoId || '',
                          ytTitle: trk.ytMatch?.title || ''
                        })
                      }
                      title={favActive ? 'Quitar de Favoritas' : 'Añadir directo a Favoritas'}
                      className={`p-2 rounded-full theme-surface hover:scale-110 transition ${
                        favActive ? '' : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      <Heart
                        key={String(favActive)}
                        className={`w-3.5 h-3.5 transition-all ${
                          favActive ? 'fill-current animate-liquid text-rose-500' : ''
                        }`}
                        style={favActive ? { color: 'var(--accent-primary)' } : undefined}
                      />
                    </button>
                  );
                })()}

                {/* Quick Add Single Track to any list in Mis Listas */}
                <button
                  type="button"
                  onClick={() =>
                    requestAddToMyList(
                      [
                        {
                          id: trk.id,
                          title: trk.title,
                          artist: trk.artist,
                          album: trk.album || currentCollection.title,
                          year: trk.year || currentCollection.year || '',
                          genre: trk.genre || currentCollection.genre || '',
                          cover: trk.cover || currentCollection.cover,
                          durationMs: trk.durationMs,
                          url: trk.ytMatch?.url || '',
                          videoId: trk.ytMatch?.videoId || '',
                          ytTitle: trk.ytMatch?.title || ''
                        }
                      ],
                      `${trk.artist} — ${trk.title}`
                    )
                  }
                  title="Elegir lista en Mis Listas..."
                  className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100 transition"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                </button>

                {trk.ytMatch && (
                  <>
                    <a
                      href={trk.ytMatch.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Ver en YouTube"
                      className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    {trk.alternatives?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setOpenAltId(openAltId === trk.id ? null : trk.id)}
                        title="Ver y elegir otros vídeos alternativos encontrados en YouTube para esta pista"
                        className="px-2.5 py-1.5 rounded-full theme-surface text-[11px] font-mono flex items-center gap-1"
                      >
                        <span>Top {trk.alternatives.length + 1}</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    )}
                  </>
                )}

                {trk.matchStatus === 'error' && !trk.ytMatch && (
                  <span className="text-xs text-red-400 font-mono">Sin coincidencia</span>
                )}
              </div>
            </div>

            {openAltId === trk.id && trk.alternatives?.length > 0 && (
              <div className="ml-10 p-3.5 rounded-2xl theme-surface space-y-1.5 text-xs animate-reveal">
                <p className="text-[11px] font-bold opacity-70 mb-1">
                  Elige otra versión disponible en YouTube:
                </p>
                {[trk.ytMatch, ...trk.alternatives].filter(Boolean).map((alt) => (
                  <button
                    key={alt.videoId}
                    type="button"
                    title={`Usar esta versión de YouTube: ${alt.title}`}
                    onClick={() => handleSwapAlternative(trk.id, alt)}
                    className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl text-left transition ${
                      alt.videoId === trk.ytMatch?.videoId ? 'theme-elevated' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{alt.title}</p>
                      <p className="text-[10px] opacity-65">
                        {alt.channel} • {alt.durationText || 'YouTube'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full theme-surface">
                      {alt.videoId === trk.ytMatch?.videoId ? 'Activa' : 'Elegir'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
