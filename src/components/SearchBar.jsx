import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Disc,
  Music2,
  User,
  Link2,
  FileSpreadsheet,
  Loader2,
  X,
  Sparkles,
  Film,
  Volume2,
  ChevronRight
} from 'lucide-react';
import { useApp, isNoisyBonusTrack } from '../context/AppContext';

export default function SearchBar() {
  const {
    config,
    setConfig,
    workerFetch,
    setCurrentCollection,
    recordHistory,
    showToast
  } = useApp();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [artistAlbums, setArtistAlbums] = useState(null);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [loadingResolve, setLoadingResolve] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchText, setBatchText] = useState('');

  const abortRef = useRef(null);
  const containerRef = useRef(null);

  const isSpotifyUrl = (text) => /(?:open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|artist)\/[a-zA-Z0-9]+|spotify:(track|album|playlist|artist):[a-zA-Z0-9]+)/i.test(text);

  // Check URL params on mount for PWA Web Share Target (shared from Spotify mobile app!)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('url') || params.get('text') || params.get('title');
    if (sharedUrl) {
      const match = sharedUrl.match(/https?:\/\/open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|artist)\/[a-zA-Z0-9]+/i);
      const cleanVal = match ? match[0] : sharedUrl;
      setQuery(cleanVal);
      // Clean URL bar without reloading
      window.history.replaceState({}, document.title, window.location.pathname);
      setTimeout(() => {
        handleDirectResolve(cleanVal);
      }, 350);
    }
  }, []); // eslint-disable-line

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Ultra-fast 180ms debounced typeahead with AbortController
  useEffect(() => {
    const q = query.trim();
    if (!q || q.length < 2 || isSpotifyUrl(q) || q.includes('\n')) {
      setSuggestions(null);
      setArtistAlbums(null);
      setLoadingSuggest(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoadingSuggest(true);
      setShowDropdown(true);
      try {
        const data = await workerFetch(`/api/autocomplete?q=${encodeURIComponent(q)}`, {
          signal: controller.signal
        });
        setSuggestions(data);
        setArtistAlbums(null);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('Autocomplete error:', err.message);
        }
      } finally {
        setLoadingSuggest(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, workerFetch]);

  // Normalize tracks into workspace collection
  const loadIntoWorkspace = (collectionData) => {
    const tracks = (collectionData.tracks || []).map((t, idx) => {
      const noisy = config.cleanStudioFilter && isNoisyBonusTrack(t.title);
      return {
        id: t.id || `trk-${Date.now()}-${idx}`,
        trackNumber: t.trackNumber || idx + 1,
        title: t.title,
        artist: t.artist || collectionData.artist || 'Artista',
        album: t.album || collectionData.title || '',
        durationMs: t.durationMs || 0,
        cover: t.cover || collectionData.cover || '',
        selected: !noisy,
        noisyFlag: noisy,
        ytMatch: null,
        alternatives: [],
        matchStatus: 'idle' // 'idle' | 'matching' | 'matched' | 'error'
      };
    });

    const col = {
      id: collectionData.id || `col-${Date.now()}`,
      title: collectionData.title || 'Selección Musical',
      artist: collectionData.artist || '',
      year: collectionData.year || '',
      cover: collectionData.cover || tracks[0]?.cover || '',
      sourceType: collectionData.sourceType || 'catalog',
      truncatedNote: collectionData.truncatedNote || '',
      tracks
    };

    setCurrentCollection(col);
    recordHistory({
      id: col.id,
      title: col.artist ? `${col.artist} — ${col.title}` : col.title,
      subtitle: `${tracks.length} pistas cargadas (${col.sourceType})`,
      cover: col.cover,
      trackCount: tracks.length,
      status: 'searched',
      payload: {
        id: col.id,
        packageName: col.artist
          ? `${col.artist} - ${col.title}${col.year ? ` (${col.year})` : ''}`
          : col.title,
        cover: col.cover,
        rawCollection: col
      }
    });
    setShowDropdown(false);
  };

  // Click on an album from autocomplete or artist discography
  const handleSelectAlbum = async (album) => {
    setLoadingResolve(true);
    setShowDropdown(false);
    try {
      const data = await workerFetch(`/api/catalog/album?id=${encodeURIComponent(album.id)}&source=${album.source || 'deezer'}`);
      loadIntoWorkspace(data);
    } catch (err) {
      showToast(`Error al cargar el álbum: ${err.message}`, 'error');
    } finally {
      setLoadingResolve(false);
    }
  };

  // Click on a single song from autocomplete
  const handleSelectTrack = (track) => {
    loadIntoWorkspace({
      id: `single-${track.id}`,
      title: track.album || track.title,
      artist: track.artist,
      cover: track.cover,
      sourceType: 'Single / Canción',
      tracks: [{ ...track, trackNumber: 1 }]
    });
  };

  // Click on an artist -> show their studio discography right inside the dropdown
  const handleSelectArtist = async (artist) => {
    setLoadingSuggest(true);
    try {
      const data = await workerFetch(`/api/catalog/artist?id=${encodeURIComponent(artist.id)}&name=${encodeURIComponent(artist.name)}`);
      setArtistAlbums({ artist, albums: data.albums || [] });
    } catch (err) {
      showToast(`No se pudo cargar la discografía: ${err.message}`, 'error');
    } finally {
      setLoadingSuggest(false);
    }
  };

  // Submit form or paste Spotify URL(s)
  const handleDirectResolve = async (overrideInput) => {
    const raw = (overrideInput ?? query).trim();
    if (!raw) return;

    // Check if Spotify URL
    if (isSpotifyUrl(raw)) {
      setLoadingResolve(true);
      setShowDropdown(false);
      try {
        const data = await workerFetch('/api/spotify/resolve', {
          method: 'POST',
          body: JSON.stringify({ url: raw })
        });
        if (data.artistAlbums) { setArtistAlbums({ artist: { name: data.artist, picture: data.cover }, albums: data.artistAlbums }); setShowDropdown(true); showToast(`Discografía de ${data.artist} cargada`, 'success'); } else { loadIntoWorkspace(data); showToast(`Cargadas ${data.tracks?.length || 0} pistas de Spotify`, 'success'); }
      } catch (err) {
        showToast(`Error leyendo URL de Spotify: ${err.message}`, 'error');
      } finally {
        setLoadingResolve(false);
      }
      return;
    }

    // Otherwise trigger search dropdown or pick top match
    setShowDropdown(true);
    if (!suggestions) {
      setLoadingSuggest(true);
      try {
        const data = await workerFetch(`/api/autocomplete?q=${encodeURIComponent(raw)}`);
        setSuggestions(data);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoadingSuggest(false);
      }
    }
  };

  // Universal Batch / CSV (Exportify) / Multi-URL / Plain Text Importer (>100 tracks ready!)
  const handleProcessBatch = async () => {
    const raw = batchText.trim();
    if (!raw) return;
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (!lines.length) return;

    setLoadingResolve(true);
    try {
      // Check if Exportify CSV header exists
      const header = lines[0].toLowerCase();
      if (header.includes('track name') && header.includes('artist name')) {
        const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
        const tIdx = headers.findIndex((h) => h.includes('track name'));
        const aIdx = headers.findIndex((h) => h.includes('artist name'));
        const alIdx = headers.findIndex((h) => h.includes('album name'));
        const dIdx = headers.findIndex((h) => h.includes('duration'));

        const parsedTracks = lines.slice(1).map((line, idx) => {
          // CSV split respecting quotes
          const cols = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g)?.map((c) => c.replace(/^"|"$/g, '').trim()) || [];
          return {
            id: `csv-${Date.now()}-${idx}`,
            trackNumber: idx + 1,
            title: cols[tIdx] || `Pista ${idx + 1}`,
            artist: cols[aIdx] || '',
            album: alIdx >= 0 ? cols[alIdx] : 'Exportify Playlist',
            durationMs: dIdx >= 0 ? parseInt(cols[dIdx], 10) || 0 : 0
          };
        }).filter((t) => t.title);

        loadIntoWorkspace({
          id: `csv-batch-${Date.now()}`,
          title: `Playlist Importada (${parsedTracks.length} temas)`,
          artist: 'Varios Artistas',
          sourceType: 'CSV / Exportify (+100 pistas)',
          tracks: parsedTracks
        });
        setShowBatchModal(false);
        setBatchText('');
        showToast(`Importadas ${parsedTracks.length} canciones desde CSV`, 'success');
        return;
      }

      // Check if multiple Spotify URLs or "Artist - Song" lines
      const spotifyLinks = lines.filter((l) => isSpotifyUrl(l));
      const plainLines = lines.filter((l) => !isSpotifyUrl(l));
      let combinedTracks = [];
      let collectionTitle = 'Lote Universal';

      for (const link of spotifyLinks) {
        const data = await workerFetch('/api/spotify/resolve', {
          method: 'POST',
          body: JSON.stringify({ url: link })
        });
        if (spotifyLinks.length === 1 && plainLines.length === 0) {
          collectionTitle = data.title || collectionTitle;
        }
        combinedTracks.push(...(data.tracks || []));
      }

      plainLines.forEach((line, i) => {
        const parts = line.split(/\s+[-–—]\s+/);
        if (parts.length >= 2) {
          combinedTracks.push({
            id: `txt-${Date.now()}-${i}`,
            title: parts.slice(1).join(' - '),
            artist: parts[0],
            durationMs: 0
          });
        } else {
          combinedTracks.push({
            id: `txt-${Date.now()}-${i}`,
            title: line,
            artist: '',
            durationMs: 0
          });
        }
      });

      combinedTracks = combinedTracks.map((t, i) => ({ ...t, trackNumber: i + 1 }));

      loadIntoWorkspace({
        id: `batch-${Date.now()}`,
        title: collectionTitle,
        artist: 'Importación por Lotes',
        sourceType: `Lote (${combinedTracks.length} pistas)`,
        tracks: combinedTracks
      });
      setShowBatchModal(false);
      setBatchText('');
      showToast(`Lote cargado con ${combinedTracks.length} pistas`, 'success');
    } catch (err) {
      showToast(`Error en importación por lotes: ${err.message}`, 'error');
    } finally {
      setLoadingResolve(false);
    }
  };

  const formatSec = (ms) => {
    if (!ms) return '';
    const totalSec = Math.round(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = String(totalSec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-3" ref={containerRef}>
      <div className="theme-card rounded-3xl p-4 sm:p-5 relative z-20">
        {/* Top Controls Row: Audio CD Priority vs Video + Batch Importer */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Omnibox Musical:</span>
            <span className="hidden sm:inline opacity-70">
              Escribe artista/álbum/canción o pega URL de Spotify
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch Audio CD vs Video */}
            <div className="inline-flex rounded-xl p-0.5 theme-surface text-xs">
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, preferMode: 'audio' }))}
                className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium transition ${
                  config.preferMode === 'audio' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> Priorizar Audio CD
              </button>
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, preferMode: 'video' }))}
                className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium transition ${
                  config.preferMode === 'video' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Film className="w-3.5 h-3.5" /> Videoclip
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowBatchModal(true)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-surface hover:opacity-90 flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Lotes / +100 CSV</span>
            </button>
          </div>
        </div>

        {/* Main Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDirectResolve();
          }}
          className="relative flex items-center gap-2"
        >
          <div className="relative flex-1">
            {isSpotifyUrl(query) ? (
              <Link2
                className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--accent-primary)' }}
              />
            ) : (
              <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
            )}

            <input
              type="text"
              value={query}
              onFocus={() => {
                if (suggestions || artistAlbums) setShowDropdown(true);
              }}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                if (!v.trim()) {
                  setSuggestions(null);
                  setArtistAlbums(null);
                  setCurrentCollection(null);
                  setShowDropdown(false);
                }
              }}
              placeholder="Ej: Daft Punk Discovery, Pink Floyd, o pega https://open.spotify.com/album/..."
              className="w-full pl-12 pr-10 py-3.5 sm:py-4 rounded-2xl text-sm sm:text-base theme-surface focus:outline-none focus:ring-2 transition"
              style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            />

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSuggestions(null);
                  setArtistAlbums(null);
                  setCurrentCollection(null);
                }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-lg opacity-60 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loadingResolve || !query.trim()}
            className="theme-btn-primary px-5 sm:px-6 py-3.5 sm:py-4 rounded-2xl text-sm flex items-center gap-2 shrink-0 shadow-md"
          >
            {loadingResolve ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando...</span>
              </>
            ) : (
              <>
                <span>{isSpotifyUrl(query) ? 'Extraer Spotify' : 'Buscar'}</span>
              </>
            )}
          </button>
        </form>

        {/* Live Typeahead Autocomplete Dropdown */}
        {showDropdown && (loadingSuggest || suggestions || artistAlbums) && (
          <div
            className="absolute left-0 right-0 top-full mt-2 rounded-3xl p-4 z-40 max-h-[72vh] overflow-y-auto shadow-2xl border"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-color)'
            }}
          >
            {loadingSuggest && (
              <div className="flex items-center justify-center gap-2 py-6 text-xs opacity-75">
                <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-primary)' }} />
                <span>Explorando catálogo musical en tiempo real...</span>
              </div>
            )}

            {/* Artist Studio Discography View */}
            {!loadingSuggest && artistAlbums && (
              <div>
                <div className="flex items-center justify-between mb-3 pb-2 border-b"
                     style={{ borderColor: 'var(--border-color)' }}>
                  <div className="flex items-center gap-2.5">
                    {artistAlbums.artist.picture && (
                      <img
                        src={artistAlbums.artist.picture}
                        alt={artistAlbums.artist.name}
                        className="w-9 h-9 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <h4 className="font-bold text-sm">
                        Discografía de {artistAlbums.artist.name}
                      </h4>
                      <p className="text-[11px] opacity-70">
                        Selecciona un álbum/CD para cargar todas sus pistas ordenadas
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setArtistAlbums(null)}
                    className="text-xs px-3 py-1 rounded-lg theme-elevated hover:opacity-90"
                  >
                    ← Volver a resultados
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {artistAlbums.albums.map((alb) => (
                    <button
                      key={alb.id}
                      onClick={() => handleSelectAlbum(alb)}
                      className="flex items-center gap-3 p-2.5 rounded-2xl theme-elevated hover:scale-[1.01] transition text-left"
                    >
                      <img
                        src={alb.cover}
                        alt={alb.title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-xs truncate">{alb.title}</p>
                        <p className="text-[11px] opacity-70">
                          {alb.year ? `${alb.year} • ` : ''}
                          {alb.recordType || 'Álbum'}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Categorized Live Suggestions: Albums, Tracks, Artists */}
            {!loadingSuggest && !artistAlbums && suggestions && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Albums Column (Priority CD feel) */}
                <div className="lg:col-span-5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-70 px-1">
                    <Disc className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <span>Álbumes / CDs</span>
                  </div>
                  {suggestions.albums?.length ? (
                    suggestions.albums.map((alb) => (
                      <button
                        key={alb.id}
                        onClick={() => handleSelectAlbum(alb)}
                        className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-white/5 transition text-left border border-transparent hover:border-current/10"
                      >
                        <img
                          src={alb.cover}
                          alt={alb.title}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 shadow"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{alb.title}</p>
                          <p className="text-[11px] truncate opacity-75">{alb.artist}</p>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md theme-elevated shrink-0">
                          CD
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="text-xs opacity-50 px-1">Sin álbumes directos</p>
                  )}
                </div>

                {/* Songs Column */}
                <div className="lg:col-span-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-70 px-1">
                    <Music2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>Canciones</span>
                  </div>
                  {suggestions.tracks?.length ? (
                    suggestions.tracks.map((trk) => (
                      <button
                        key={trk.id}
                        onClick={() => handleSelectTrack(trk)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-2xl hover:bg-white/5 transition text-left"
                      >
                        <img
                          src={trk.cover}
                          alt={trk.title}
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{trk.title}</p>
                          <p className="text-[11px] truncate opacity-70">
                            {trk.artist} {trk.durationMs ? `• ${formatSec(trk.durationMs)}` : ''}
                          </p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <p className="text-xs opacity-50 px-1">Sin canciones directas</p>
                  )}
                </div>

                {/* Artists Column */}
                <div className="lg:col-span-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-70 px-1">
                    <User className="w-3.5 h-3.5 text-purple-400" />
                    <span>Artistas (Ver Discos)</span>
                  </div>
                  {suggestions.artists?.length ? (
                    suggestions.artists.map((art) => (
                      <button
                        key={art.id}
                        onClick={() => handleSelectArtist(art)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-2xl hover:bg-white/5 transition text-left"
                      >
                        {art.picture ? (
                          <img
                            src={art.picture}
                            alt={art.name}
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full theme-elevated flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{art.name}</p>
                          <p className="text-[10px] opacity-65">Abrir discografía →</p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <p className="text-xs opacity-50 px-1">Sin artistas</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Universal Batch & CSV (+100 tracks) Modal */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="theme-card w-full max-w-2xl rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  Importador Universal por Lotes y Mega-Playlists (+100 temas)
                </h3>
                <p className="text-xs opacity-75 mt-0.5">
                  Pega varios enlaces de Spotify, una lista &quot;Artista - Canción&quot; línea por línea, o el contenido CSV de Exportify.
                </p>
              </div>
              <button
                onClick={() => setShowBatchModal(false)}
                className="p-2 rounded-xl theme-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={9}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={`Ejemplos admitidos:
https://open.spotify.com/track/...
https://open.spotify.com/album/...
Daft Punk - Digital Love
Pink Floyd - Time

O pega directamente el texto completo de un CSV de Exportify para playlists de 200-500 canciones.`}
              className="w-full p-4 rounded-2xl text-xs font-mono theme-surface focus:outline-none focus:ring-2"
              style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            />

            <div className="flex items-center justify-between gap-3">
              <label className="px-3.5 py-2 rounded-xl text-xs font-semibold theme-surface cursor-pointer hover:opacity-90">
                Subir archivo .CSV / .TXT
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setBatchText(String(reader.result || ''));
                    reader.readAsText(file);
                  }}
                />
              </label>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowBatchModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold theme-surface"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleProcessBatch}
                  disabled={loadingResolve || !batchText.trim()}
                  className="theme-btn-primary px-5 py-2.5 rounded-xl text-xs flex items-center gap-2"
                >
                  {loadingResolve ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>Cargar Lote en el Estudio</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
