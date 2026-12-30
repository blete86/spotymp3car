import React, { useState, useRef } from 'react';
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
  Loader2,
  PauseCircle,
  PlayCircle,
  ExternalLink,
  ChevronDown,
  Filter,
  Disc3,
  AlertTriangle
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
    currentCollection,
    setCurrentCollection,
    loadingCollection,
    requestAddToCrate,
    updateHistoryStatus,
    recordHistory,
    setPreviewTrack,
    showToast
  } = useApp();

  const meta = getThemeMeta(theme);
  const isFluidTheme = meta.layout !== 'classic';
  const useLiquidHeart = meta.id === 'melodies' || meta.id === 'bepop';

  const [matchingActive, setMatchingActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [openAltId, setOpenAltId] = useState(null);
  const [containerFormat, setContainerFormat] = useState('crawljob');
  const pauseRef = useRef(false);

  // Skeleton Reveal while loading album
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

  const tracks = currentCollection.tracks || [];
  const selectedTracks = tracks.filter((t) => t.selected);
  const matchedSelectedTracks = selectedTracks.filter((t) => t.ytMatch?.url);

  const packageName = currentCollection.artist
    ? `${currentCollection.artist} - ${currentCollection.title}${currentCollection.year ? ` (${currentCollection.year})` : ''}`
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

  // Returns latest tracks state after Smart Match finishes so handleAddToCrate can chain seamlessly!
  const runSmartMatch = async (onlyUnmatched = false) => {
    const targets = tracks.filter((t) => t.selected && (!onlyUnmatched || !t.ytMatch));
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
    showToast(`Smart Match completado (${completed} pistas procesadas)`, 'success');

    return tracks.map((t) => (updatedMap.has(t.id) ? { ...t, ...updatedMap.get(t.id) } : t));
  };

  const handleSwapAlternative = (trackId, altItem) => {
    setCurrentCollection((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, ytMatch: altItem } : t))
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

  // Fixed & Smart "Añadir a Bandeja": if not matched yet, auto-matches first and then opens CrateChoiceModal!
  const handleAddToCrate = async () => {
    if (!selectedTracks.length) {
      showToast('Marca al menos una canción de la lista.', 'error');
      return;
    }

    let sourceTracks = tracks;
    const unmatchedSelected = selectedTracks.filter((t) => !t.ytMatch?.url);
    if (unmatchedSelected.length > 0) {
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
        payload: pkg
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
      showToast(`Descargado ${cleanFile}.crawljob (detección nativa mp4/m4a)`, 'success');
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
    <div className={`${isFluidTheme ? 'space-y-8' : 'theme-card p-5 sm:p-7 space-y-6'} animate-reveal`}>
      {/* LARGE HERO COVER & ALBUM INFO */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b"
           style={{ borderColor: 'var(--border-color)' }}>
        <div className="flex flex-col sm:flex-row sm:items-end gap-6">
          {currentCollection.cover ? (
            <img
              src={currentCollection.cover}
              alt={currentCollection.title}
              className={`w-36 h-36 sm:w-48 sm:h-48 object-cover shadow-2xl shrink-0 transition-transform duration-500 hover:scale-[1.02] ${
                meta.layout === 'poster' ? 'rounded-none' : 'rounded-3xl'
              }`}
            />
          ) : (
            <div className="w-36 h-36 sm:w-48 sm:h-48 rounded-3xl theme-surface flex items-center justify-center shrink-0">
              <Disc3 className="w-16 h-16 opacity-40" />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[11px] font-mono font-bold uppercase px-3 py-1 rounded-full theme-elevated"
                style={{ color: 'var(--accent-primary)' }}
              >
                {currentCollection.sourceType}
              </span>
              {currentCollection.year && (
                <span className="text-xs font-mono opacity-75">• {currentCollection.year}</span>
              )}
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
              {currentCollection.title}
            </h2>
            {currentCollection.artist && (
              <p className="text-base sm:text-lg font-semibold opacity-85">{currentCollection.artist}</p>
            )}
            <p className="text-xs opacity-65 pt-1">
              {selectedTracks.length} de {tracks.length} canciones seleccionadas •{' '}
              {matchedSelectedTracks.length} listas con enlace YouTube
            </p>
          </div>
        </div>

        {/* BUTTON-TO-PROGRESS SMART MATCH + MULTI-CRATE BUTTON */}
        <div className="flex flex-wrap items-center gap-3">
          {!matchingActive ? (
            <button
              type="button"
              onClick={() => runSmartMatch(false)}
              disabled={!selectedTracks.length}
              className="theme-btn-primary px-6 py-3.5 text-xs sm:text-sm flex items-center gap-2 shadow-xl"
            >
              <Sparkles className="w-4 h-4" />
              <span>Buscar Enlaces YouTube ({selectedTracks.length})</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div
                className="relative overflow-hidden h-12 w-56 rounded-full theme-surface flex items-center justify-center text-xs font-bold shadow-inner"
              >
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
                className="px-3.5 py-3 rounded-full text-xs font-bold theme-surface flex items-center gap-1.5"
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

          <button
            type="button"
            onClick={handleAddToCrate}
            disabled={matchingActive || !selectedTracks.length}
            className="px-5 py-3.5 rounded-full text-xs sm:text-sm font-bold theme-elevated hover:scale-[1.02] active:scale-95 disabled:opacity-40 flex items-center gap-2 transition"
          >
            <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Añadir a Bandeja...</span>
          </button>
        </div>
      </div>

      {currentCollection.truncatedNote && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{currentCollection.truncatedNote}</span>
        </div>
      )}

      {/* ACTION RIBBON (Frameless on new themes) */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAll}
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
            className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
              config.cleanStudioFilter ? 'theme-elevated' : 'theme-surface opacity-70 hover:opacity-100'
            }`}
          >
            <Filter className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Edición Limpia CD</span>
          </button>
        </div>

        {/* 3 JDownloader Buttons (Auto-match if clicked directly!) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDirectCNL2}
            disabled={matchingActive || !selectedTracks.length}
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
              className="px-3.5 py-2 text-xs font-semibold hover:bg-white/5 disabled:opacity-40 flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Contenedor .{containerFormat}</span>
            </button>
            <select
              value={containerFormat}
              onChange={(e) => setContainerFormat(e.target.value)}
              className="px-2 py-2 text-[11px] font-mono bg-transparent focus:outline-none border-l"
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
            className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-95 disabled:opacity-40 flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar URLs</span>
          </button>
        </div>
      </div>

      {/* FRAMELESS TRACKLIST ROWS WITH VELOCITY TILT & LIQUID HEART */}
      <div className="space-y-1">
        {tracks.map((trk, idx) => (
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
                {/* Liquid Heart or Elastic Check */}
                <button
                  type="button"
                  onClick={() => toggleTrack(trk.id)}
                  className="shrink-0 focus:outline-none"
                  title={trk.selected ? 'Quitar selección' : 'Seleccionar pista'}
                >
                  {useLiquidHeart ? (
                    <Heart
                      key={String(trk.selected)}
                      className={`w-5 h-5 transition-all ${
                        trk.selected ? 'fill-current animate-liquid' : 'opacity-45 hover:opacity-80'
                      }`}
                      style={trk.selected ? { color: 'var(--accent-primary)' } : undefined}
                    />
                  ) : trk.selected ? (
                    <CheckSquare
                      key="on"
                      className="w-4 h-4 animate-elastic"
                      style={{ color: 'var(--accent-primary)' }}
                    />
                  ) : (
                    <Square className="w-4 h-4 opacity-50" />
                  )}
                </button>

                <span className="w-7 text-xs font-mono opacity-50 shrink-0">
                  #{String(trk.trackNumber || idx + 1).padStart(2, '0')}
                </span>

                {(trk.cover || currentCollection.cover) && (
                  <img
                    src={trk.cover || currentCollection.cover}
                    alt={trk.title}
                    className="w-11 h-11 rounded-lg object-cover shrink-0 hidden sm:block shadow"
                  />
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
                  <p className="text-xs opacity-65 truncate">
                    {trk.artist} • <span className="font-mono">{formatDuration(trk.durationMs)}</span>
                  </p>
                </div>
              </div>

              {/* YouTube Match Result + MiniPlayer + Alternatives */}
              <div className="flex items-center gap-2 shrink-0 ml-10 sm:ml-0">
                {trk.matchStatus === 'matching' && (
                  <span className="text-xs font-mono flex items-center gap-1.5 opacity-75">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                    <span>Sincronizando...</span>
                  </span>
                )}

                {trk.ytMatch && (
                  <>
                    <div className="hidden lg:flex flex-col items-end max-w-[260px]">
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

                    <button
                      type="button"
                      onClick={() =>
                        setPreviewTrack({
                          title: trk.title,
                          artist: trk.artist,
                          videoId: trk.ytMatch.videoId,
                          ytTitle: trk.ytMatch.title
                        })
                      }
                      title="Pre-escuchar"
                      className="p-2 rounded-full theme-surface hover:scale-110 transition"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>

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
