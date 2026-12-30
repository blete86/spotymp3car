import React, { useState, useRef } from 'react';
import {
  Play,
  CheckSquare,
  Square,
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
import {
  sendClickNLoad2,
  buildCrawljobContent,
  triggerDownload,
  generateRSDFContent,
  sanitizeFilename
} from '../utils/jdownloader';

export default function TrackList({ onGoToCrate }) {
  const {
    config,
    setConfig,
    workerFetch,
    currentCollection,
    setCurrentCollection,
    setPendingCratePackage,
    updateHistoryStatus,
    recordHistory,
    setPreviewTrack,
    showToast
  } = useApp();

  const [matchingActive, setMatchingActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [openAltId, setOpenAltId] = useState(null);
  const [containerFormat, setContainerFormat] = useState('crawljob'); // 'crawljob' | 'rsdf'
  const pauseRef = useRef(false);

  if (!currentCollection) {
    return (
      <div className="theme-card rounded-3xl p-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center theme-elevated">
          <Disc3 className="w-8 h-8 animate-spin" style={{ animationDuration: '9s', color: 'var(--accent-primary)' }} />
        </div>
        <div className="max-w-md mx-auto">
          <h2 className="text-lg font-bold">Tu Estudio SonarSync está listo</h2>
          <p className="text-xs opacity-75 mt-1.5 leading-relaxed">
            Escribe el nombre de un artista, álbum o canción arriba para ver sugerencias instantáneas, o pega directamente un enlace de Spotify (canción, álbum o playlist).
          </p>
        </div>
      </div>
    );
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
        ? 'Filtro CD Estudio activado: desmarcados tracks Live/Commentary/Remix extra'
        : 'Filtro CD Estudio desactivado',
      'info'
    );
  };

  // Controlled Batch Smart-Matching with Pause/Resume for playlists >100 songs
  const runSmartMatch = async (onlyUnmatched = true) => {
    const targets = tracks.filter((t) => t.selected && (!onlyUnmatched || !t.ytMatch));
    if (!targets.length) {
      showToast('Todas las pistas seleccionadas ya tienen enlace de YouTube.', 'info');
      return;
    }

    setMatchingActive(true);
    setPaused(false);
    pauseRef.current = false;
    setProgress({ done: 0, total: targets.length });

    let completed = 0;
    const CONCURRENCY = 3;

    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      while (pauseRef.current) {
        await new Promise((r) => setTimeout(r, 300));
      }

      const chunk = targets.slice(i, i + CONCURRENCY);
      // Mark chunk as matching
      const chunkIds = new Set(chunk.map((c) => c.id));
      setCurrentCollection((prev) => ({
        ...prev,
        tracks: prev.tracks.map((t) => (chunkIds.has(t.id) ? { ...t, matchStatus: 'matching' } : t))
      }));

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

            setCurrentCollection((prev) => ({
              ...prev,
              tracks: prev.tracks.map((t) =>
                t.id === trk.id
                  ? {
                      ...t,
                      ytMatch: res.bestMatch || null,
                      alternatives: res.alternatives || [],
                      matchStatus: res.bestMatch ? 'matched' : 'error'
                    }
                  : t
              )
            }));
          } catch {
            setCurrentCollection((prev) => ({
              ...prev,
              tracks: prev.tracks.map((t) =>
                t.id === trk.id ? { ...t, matchStatus: 'error' } : t
              )
            }));
          } finally {
            completed += 1;
            setProgress({ done: completed, total: targets.length });
          }
        })
      );
    }

    setMatchingActive(false);
    showToast(`Smart Match completado (${completed} pistas procesadas)`, 'success');
  };

  const handleSwapAlternative = (trackId, altItem) => {
    setCurrentCollection((prev) => ({
      ...prev,
      tracks: prev.tracks.map((t) =>
        t.id === trackId ? { ...t, ytMatch: altItem } : t
      )
    }));
    setOpenAltId(null);
  };

  const buildCurrentPackage = () => ({
    id: currentCollection.id,
    packageName,
    cover: currentCollection.cover,
    tracks: matchedSelectedTracks.map((t, idx) => ({
      trackNumber: t.trackNumber || idx + 1,
      title: t.title,
      artist: t.artist,
      durationMs: t.durationMs,
      url: t.ytMatch.url,
      videoId: t.ytMatch.videoId
    }))
  });

  // Action: Add to Multi-Album Crate
  const handleAddToCrate = () => {
    if (!matchedSelectedTracks.length) {
      showToast('Primero pulsa "Buscar Enlaces YouTube" para las pistas seleccionadas.', 'error');
      return;
    }
    setPendingCratePackage(buildCurrentPackage());
  };

  // Action 1: Direct Click'n'Load 2
  const handleDirectCNL2 = async () => {
    if (!matchedSelectedTracks.length) {
      showToast('Primero busca las coincidencias de YouTube.', 'error');
      return;
    }
    try {
      const pkg = buildCurrentPackage();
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

  // Action 2: Download Container (.crawljob vitaminized or .rsdf encrypted)
  const handleDownloadContainer = () => {
    if (!matchedSelectedTracks.length) {
      showToast('Primero busca las coincidencias de YouTube.', 'error');
      return;
    }
    const pkg = buildCurrentPackage();
    const cleanFile = sanitizeFilename(packageName) || 'SonarSync_Album';

    if (containerFormat === 'crawljob') {
      const content = buildCrawljobContent([pkg], {
        cdNumbering: config.cdNumbering,
        autoStart: config.autoStartJD
      });
      triggerDownload(content, `${cleanFile}.crawljob`);
      showToast(`Descargado contenedor ${cleanFile}.crawljob con orden de CD`, 'success');
    } else {
      const urls = pkg.tracks.map((t) => t.url);
      const rsdf = generateRSDFContent(urls);
      triggerDownload(rsdf, `${cleanFile}.rsdf`, 'application/octet-stream');
      showToast(`Descargado contenedor cifrado ${cleanFile}.rsdf`, 'success');
    }

    updateHistoryStatus(currentCollection.id, 'sent');
  };

  // Action 3: Copy URLs to Clipboard
  const handleCopyLinks = async () => {
    if (!matchedSelectedTracks.length) {
      showToast('Primero busca las coincidencias de YouTube.', 'error');
      return;
    }
    const urls = matchedSelectedTracks.map((t) => t.ytMatch.url).join('\n');
    await navigator.clipboard.writeText(urls);
    updateHistoryStatus(currentCollection.id, 'sent');
    showToast(`${matchedSelectedTracks.length} enlaces de YouTube copiados al portapapeles`, 'success');
  };

  const formatDuration = (ms) => {
    if (!ms) return '--:--';
    const sec = Math.round(ms / 1000);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };

  const getPrecisionBadge = (precision) => {
    if (precision === 'exact') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          ● Exacto CD
        </span>
      );
    }
    if (precision === 'close') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-400 border border-amber-500/30">
          ● Aprox
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sky-500/15 text-sky-400 border border-sky-500/30">
        ● Match
      </span>
    );
  };

  return (
    <div className="theme-card rounded-3xl p-4 sm:p-6 space-y-5">
      {/* Album / Collection Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b"
           style={{ borderColor: 'var(--border-color)' }}>
        <div className="flex items-center gap-4">
          {currentCollection.cover ? (
            <img
              src={currentCollection.cover}
              alt={currentCollection.title}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shadow-lg shrink-0"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl theme-elevated flex items-center justify-center shrink-0">
              <Disc3 className="w-9 h-9 opacity-50" />
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full theme-elevated"
                    style={{ color: 'var(--accent-primary)' }}>
                {currentCollection.sourceType}
              </span>
              {currentCollection.year && (
                <span className="text-xs font-mono opacity-70">{currentCollection.year}</span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold mt-1">{currentCollection.title}</h2>
            {currentCollection.artist && (
              <p className="text-sm opacity-80 font-medium">{currentCollection.artist}</p>
            )}
            <p className="text-xs opacity-65 mt-1">
              {selectedTracks.length} de {tracks.length} pistas marcadas •{' '}
              {matchedSelectedTracks.length} con URL de YouTube lista
            </p>
          </div>
        </div>

        {/* Primary Smart Match Button */}
        <div className="flex flex-wrap items-center gap-2">
          {!matchingActive ? (
            <button
              onClick={() => runSmartMatch(false)}
              disabled={!selectedTracks.length}
              className="theme-btn-primary px-5 py-3 rounded-2xl text-xs sm:text-sm flex items-center gap-2 shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              <span>Buscar Enlaces YouTube ({selectedTracks.length})</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl theme-elevated text-xs">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              <span className="font-mono">
                {progress.done}/{progress.total}
              </span>
              <button
                onClick={() => {
                  pauseRef.current = !pauseRef.current;
                  setPaused(pauseRef.current);
                }}
                className="ml-2 px-2.5 py-1 rounded-lg theme-surface flex items-center gap-1 font-semibold"
              >
                {paused ? (
                  <>
                    <PlayCircle className="w-3.5 h-3.5 text-emerald-400" /> Reanudar
                  </>
                ) : (
                  <>
                    <PauseCircle className="w-3.5 h-3.5 text-amber-400" /> Pausar
                  </>
                )}
              </button>
            </div>
          )}

          <button
            onClick={handleAddToCrate}
            disabled={!matchedSelectedTracks.length}
            className="px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold theme-surface hover:opacity-90 disabled:opacity-40 flex items-center gap-2 transition"
          >
            <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Añadir a Bandeja Multi-CD</span>
          </button>
        </div>
      </div>

      {currentCollection.truncatedNote && (
        <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{currentCollection.truncatedNote}</span>
        </div>
      )}

      {/* Toolbar: Select All, Clean CD Filter, Numbering Toggle & 3 JDownloader Dispatch Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl theme-surface">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleAll}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-elevated flex items-center gap-1.5"
          >
            {tracks.every((t) => t.selected) ? (
              <CheckSquare className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            ) : (
              <Square className="w-3.5 h-3.5 opacity-60" />
            )}
            <span>Marcar Todas</span>
          </button>

          <button
            onClick={toggleCleanStudioFilter}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
              config.cleanStudioFilter ? 'theme-elevated ring-1' : 'opacity-65 hover:opacity-100'
            }`}
            style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            title="Desmarca automáticamente comentarios, pistas en vivo repetidas o karaoke"
          >
            <Filter className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Edición Limpia CD</span>
          </button>

          <label className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-xl theme-elevated cursor-pointer">
            <input
              type="checkbox"
              checked={config.cdNumbering}
              onChange={(e) => setConfig((c) => ({ ...c, cdNumbering: e.target.checked }))}
              className="accent-emerald-400"
            />
            <span>Numerar 01 - Pista</span>
          </label>
        </div>

        {/* 3 JDownloader Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDirectCNL2}
            disabled={!matchedSelectedTracks.length}
            className="theme-btn-primary px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5"
            title="Envía todas las canciones directamente a JDownloader abierto en este PC"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Enviar a JDownloader</span>
          </button>

          <div className="inline-flex rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-color)' }}>
            <button
              onClick={handleDownloadContainer}
              disabled={!matchedSelectedTracks.length}
              className="px-3 py-2 text-xs font-semibold theme-elevated hover:opacity-90 disabled:opacity-40 flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Descargar .{containerFormat}</span>
            </button>
            <select
              value={containerFormat}
              onChange={(e) => setContainerFormat(e.target.value)}
              className="px-1.5 py-2 text-[11px] font-mono theme-surface focus:outline-none border-l"
              style={{ borderColor: 'var(--border-color)' }}
              title="Elegir tipo de contenedor JDownloader"
            >
              <option value="crawljob">.crawljob (Carpeta + Orden CD)</option>
              <option value="rsdf">.rsdf (Cifrado AES)</option>
            </select>
          </div>

          <button
            onClick={handleCopyLinks}
            disabled={!matchedSelectedTracks.length}
            className="px-3 py-2 rounded-xl text-xs font-semibold theme-elevated hover:opacity-90 disabled:opacity-40 flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar URLs</span>
          </button>
        </div>
      </div>

      {/* Tracklist Table */}
      <div className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
        {tracks.map((trk, idx) => (
          <div
            key={trk.id}
            className={`py-3 px-2 rounded-xl transition flex flex-col gap-2 ${
              trk.selected ? '' : 'opacity-45'
            } hover:bg-white/[0.03]`}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              {/* Left: Checkbox + CD Track Number + Title/Artist */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button onClick={() => toggleTrack(trk.id)} className="shrink-0">
                  {trk.selected ? (
                    <CheckSquare className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  ) : (
                    <Square className="w-4 h-4 opacity-60" />
                  )}
                </button>

                <span className="w-7 text-xs font-mono opacity-60 shrink-0">
                  {String(trk.trackNumber || idx + 1).padStart(2, '0')}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold truncate">{trk.title}</p>
                    {trk.noisyFlag && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 shrink-0">
                        Extra/Live
                      </span>
                    )}
                  </div>
                  <p className="text-xs opacity-70 truncate">
                    {trk.artist} • <span className="font-mono">{formatDuration(trk.durationMs)}</span>
                  </p>
                </div>
              </div>

              {/* Right: YouTube Match Info + Precision Badge + Preview Play + Alt Switcher */}
              <div className="flex items-center gap-2 shrink-0 ml-9 sm:ml-0">
                {trk.matchStatus === 'matching' && (
                  <span className="text-xs font-mono flex items-center gap-1.5 opacity-75">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Buscando...
                  </span>
                )}

                {trk.ytMatch && (
                  <>
                    <div className="hidden md:flex flex-col items-end max-w-[260px]">
                      <span className="text-xs truncate w-full text-right font-medium">
                        {trk.ytMatch.title}
                      </span>
                      <span className="text-[10px] opacity-65 truncate">
                        {trk.ytMatch.channel} {trk.ytMatch.durationText ? `(${trk.ytMatch.durationText})` : ''}
                      </span>
                    </div>

                    {getPrecisionBadge(trk.ytMatch.precision)}

                    {/* Mini-Player Pre-listen button */}
                    <button
                      onClick={() =>
                        setPreviewTrack({
                          title: trk.title,
                          artist: trk.artist,
                          videoId: trk.ytMatch.videoId,
                          ytTitle: trk.ytMatch.title
                        })
                      }
                      title="Pre-escuchar audio/vídeo en el reproductor flotante"
                      className="p-2 rounded-xl theme-elevated hover:scale-105 transition"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>

                    <a
                      href={trk.ytMatch.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir en YouTube"
                      className="p-2 rounded-xl theme-elevated opacity-75 hover:opacity-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    {trk.alternatives?.length > 0 && (
                      <button
                        onClick={() => setOpenAltId(openAltId === trk.id ? null : trk.id)}
                        title="Cambiar entre resultados alternativos de YouTube"
                        className="px-2 py-1.5 rounded-xl theme-elevated text-[11px] font-mono flex items-center gap-1"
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

            {/* Expandable Top Alternatives selector */}
            {openAltId === trk.id && trk.alternatives?.length > 0 && (
              <div className="ml-9 p-3 rounded-2xl theme-surface space-y-1.5 text-xs">
                <p className="text-[11px] font-bold opacity-70 mb-1">
                  Selecciona otra versión en YouTube para esta pista:
                </p>
                {[trk.ytMatch, ...trk.alternatives].filter(Boolean).map((alt) => (
                  <button
                    key={alt.videoId}
                    onClick={() => handleSwapAlternative(trk.id, alt)}
                    className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl text-left transition ${
                      alt.videoId === trk.ytMatch?.videoId
                        ? 'theme-elevated ring-1'
                        : 'hover:bg-white/5'
                    }`}
                    style={{ '--tw-ring-color': 'var(--accent-primary)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{alt.title}</p>
                      <p className="text-[10px] opacity-65">
                        {alt.channel} • {alt.durationText || 'YouTube'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded theme-elevated">
                      {alt.videoId === trk.ytMatch?.videoId ? 'Seleccionado' : 'Usar este'}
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
