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
  Film,
  Volume2,
  Play
} from 'lucide-react';
import { useApp, isNoisyBonusTrack } from '../context/AppContext';
import { getThemeMeta } from '../utils/themes';

const RECORD_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'album', label: 'Álbumes' },
  { id: 'single', label: 'Singles' },
  { id: 'ep', label: 'EPs' },
  { id: 'compile', label: 'Recopilatorios / Otros' }
];

export default function SearchBar() {
  const {
    theme,
    config,
    setConfig,
    workerFetch,
    setCurrentCollection,
    setLoadingCollection,
    recordHistory,
    showToast
  } = useApp();

  const meta = getThemeMeta(theme);

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState(null);
  const [artistAlbums, setArtistAlbums] = useState(null);
  const [discFilter, setDiscFilter] = useState('all');
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [loadingResolve, setLoadingResolve] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchText, setBatchText] = useState('');

  const abortRef = useRef(null);
  const containerRef = useRef(null);

  const isSpotifyUrl = (text) =>
    /(?:open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|artist)\/[a-zA-Z0-9]+|spotify:(track|album|playlist|artist):[a-zA-Z0-9]+)/i.test(
      text
    );

  // PWA Share Target check
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUrl = params.get('url') || params.get('text') || params.get('title');
    if (sharedUrl) {
      const match = sharedUrl.match(
        /https?:\/\/open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|artist)\/[a-zA-Z0-9]+/i
      );
      const cleanVal = match ? match[0] : sharedUrl;
      setQuery(cleanVal);
      window.history.replaceState({}, document.title, window.location.pathname);
      setTimeout(() => {
        handleDirectResolve(cleanVal);
      }, 350);
    }
  }, []); // eslint-disable-line

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Debounced Live Typeahead
  useEffect(() => {
    const q = query.trim();
    if (!q || q.length < 2 || isSpotifyUrl(q) || q.includes('\n')) {
      setSuggestions(null);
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

  const clearEverything = () => {
    setQuery('');
    setSuggestions(null);
    setArtistAlbums(null);
    setCurrentCollection(null);
    setShowDropdown(false);
  };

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
        matchStatus: 'idle'
      };
    });

    const col = {
      id: collectionData.id || `col-${Date.now()}`,
      title: collectionData.title || 'Selección Musical',
      artist: collectionData.artist || '',
      year: collectionData.year || '',
      cover: collectionData.cover || tracks[0]?.cover || '',
      sourceType: collectionData.sourceType || 'CD / Álbum',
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

  const handleSelectAlbum = async (album) => {
    setLoadingResolve(true);
    setLoadingCollection(true);
    setShowDropdown(false);
    try {
      const data = await workerFetch(
        `/api/catalog/album?id=${encodeURIComponent(album.id)}&source=${album.source || 'deezer'}`
      );
      loadIntoWorkspace(data);
    } catch (err) {
      showToast(`Error al cargar el álbum: ${err.message}`, 'error');
    } finally {
      setLoadingResolve(false);
      setLoadingCollection(false);
    }
  };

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

  const handleSelectArtist = async (artist) => {
    setLoadingResolve(true);
    setShowDropdown(false);
    setCurrentCollection(null);
    setDiscFilter('all');
    try {
      const data = await workerFetch(
        `/api/catalog/artist?id=${encodeURIComponent(artist.id)}&name=${encodeURIComponent(artist.name)}`
      );
      setArtistAlbums({ artist, albums: data.albums || [] });
    } catch (err) {
      showToast(`No se pudo cargar la discografía: ${err.message}`, 'error');
    } finally {
      setLoadingResolve(false);
    }
  };

  const handleDirectResolve = async (overrideInput) => {
    const raw = (overrideInput ?? query).trim();
    if (!raw) return;

    if (isSpotifyUrl(raw)) {
      setLoadingResolve(true);
      setLoadingCollection(true);
      setShowDropdown(false);
      try {
        const data = await workerFetch('/api/spotify/resolve', {
          method: 'POST',
          body: JSON.stringify({ url: raw })
        });
        if (data.artistAlbums) {
          setCurrentCollection(null);
          setDiscFilter('all');
          setArtistAlbums({
            artist: { name: data.artist, picture: data.cover },
            albums: data.artistAlbums
          });
          showToast(`Discografía de ${data.artist} (${data.artistAlbums.length} lanzamientos)`, 'success');
        } else {
          setArtistAlbums(null);
          loadIntoWorkspace(data);
          showToast(`Cargadas ${data.tracks?.length || 0} pistas de Spotify`, 'success');
        }
      } catch (err) {
        showToast(`Error leyendo URL de Spotify: ${err.message}`, 'error');
      } finally {
        setLoadingResolve(false);
        setLoadingCollection(false);
      }
      return;
    }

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
      const header = lines[0].toLowerCase();
      if (header.includes('track name') && header.includes('artist name')) {
        const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
        const tIdx = headers.findIndex((h) => h.includes('track name'));
        const aIdx = headers.findIndex((h) => h.includes('artist name'));
        const alIdx = headers.findIndex((h) => h.includes('album name'));
        const dIdx = headers.findIndex((h) => h.includes('duration'));

        const parsedTracks = lines
          .slice(1)
          .map((line, idx) => {
            const cols =
              line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g)?.map((c) => c.replace(/^"|"$/g, '').trim()) || [];
            return {
              id: `csv-${Date.now()}-${idx}`,
              trackNumber: idx + 1,
              title: cols[tIdx] || `Pista ${idx + 1}`,
              artist: cols[aIdx] || '',
              album: alIdx >= 0 ? cols[alIdx] : 'Exportify Playlist',
              durationMs: dIdx >= 0 ? parseInt(cols[dIdx], 10) || 0 : 0
            };
          })
          .filter((t) => t.title);

        setArtistAlbums(null);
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
      setArtistAlbums(null);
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
    return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, '0')}`;
  };

  const normalizeRecordCategory = (rt = '') => {
    const low = rt.toLowerCase();
    if (low === 'album') return 'album';
    if (low === 'single') return 'single';
    if (low === 'ep') return 'ep';
    return 'compile';
  };

  const recordTypeLabel = (rt = '') => {
    const cat = normalizeRecordCategory(rt);
    if (cat === 'album') return 'ÁLBUM';
    if (cat === 'single') return 'SINGLE';
    if (cat === 'ep') return 'EP';
    return 'COMPILACIÓN';
  };

  const filteredDiscography = artistAlbums
    ? artistAlbums.albums.filter((a) =>
        discFilter === 'all' ? true : normalizeRecordCategory(a.recordType) === discFilter
      )
    : [];

  return (
    <div className="space-y-8" ref={containerRef}>
      {/* THEME-SPECIFIC HERO HEADERS (Makes Melodies, Nocturna, and Bepop unmistakably distinct!) */}
      {meta.layout === 'poster' && !artistAlbums && (
        <div className="pt-4 pb-2 text-center space-y-3 animate-reveal">
          <div
            className="inline-block px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.22em] border"
            style={{ borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }}
          >
            DIRECT AUDIO SOURCING &amp; DISPATCH
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-none tracking-tight">
            FULL ALBUMS.{' '}
            <span style={{ color: 'var(--accent-primary)' }}>STUDIO MASTERS.</span>{' '}
            LIVE SYNC.
          </h1>
          <p className="text-xs sm:text-sm max-w-xl mx-auto opacity-75">
            Pega cualquier enlace de canción, álbum, playlist o artista de Spotify o explora discografías completas listas para JDownloader.
          </p>
        </div>
      )}

      {meta.layout === 'floating' && !artistAlbums && (
        <div className="pt-4 pb-1 text-center space-y-2.5 animate-reveal">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Non-stop music sourcing,{' '}
            <span style={{ color: 'var(--accent-primary)' }}>sin límites.</span>
          </h1>
          <p className="text-xs sm:text-sm opacity-70 max-w-lg mx-auto">
            Encuentra discos completos, sencillos o listas públicas y sincronízalos en un clic.
          </p>
        </div>
      )}

      {meta.layout === 'sidebar' && !artistAlbums && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1 animate-reveal">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest opacity-60">
              ESTUDIO PERSONAL
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight mt-0.5">
              Toda tu música <span style={{ color: 'var(--accent-primary)' }}>en un solo lugar</span>
            </h1>
          </div>
        </div>
      )}

      {/* SEARCH BAR / EXPANDABLE OMNIBOX */}
      <div
        className={`relative z-20 transition-all duration-300 ${
          meta.layout === 'classic'
            ? 'theme-card p-4 sm:p-5'
            : meta.layout === 'floating'
            ? `mx-auto transition-all duration-300 ${focused || query ? 'max-w-4xl' : 'max-w-2xl'}`
            : ''
        }`}
      >
        {/* Top Micro Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs opacity-75">
            <span>Modo de búsqueda:</span>
            <div className="inline-flex rounded-full p-0.5 theme-surface">
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, preferMode: 'audio' }))}
                className={`px-3 py-1 rounded-full flex items-center gap-1.5 text-xs font-semibold transition ${
                  config.preferMode === 'audio' ? 'theme-btn-primary animate-elastic' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> Audio CD
              </button>
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, preferMode: 'video' }))}
                className={`px-3 py-1 rounded-full flex items-center gap-1.5 text-xs font-semibold transition ${
                  config.preferMode === 'video' ? 'theme-btn-primary animate-elastic' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Film className="w-3.5 h-3.5" /> Videoclip
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowBatchModal(true)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold theme-surface hover:opacity-95 flex items-center gap-1.5 transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Importar Lote / +100 CSV</span>
          </button>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDirectResolve();
          }}
          className="relative flex items-center gap-2.5"
        >
          <div className="relative flex-1">
            {isSpotifyUrl(query) ? (
              <Link2
                className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--accent-primary)' }}
              />
            ) : (
              <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 opacity-55" />
            )}

            <input
              type="text"
              value={query}
              onFocus={() => {
                setFocused(true);
                if (suggestions) setShowDropdown(true);
              }}
              onBlur={() => setFocused(false)}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                if (!v.trim()) {
                  clearEverything();
                }
              }}
              placeholder="Busca artista, álbum, canción o pega enlace Spotify (canción, álbum, playlist o artista)..."
              className={`w-full pl-12 pr-11 py-4 text-sm sm:text-base theme-surface focus:outline-none focus:ring-2 transition-all ${
                meta.layout === 'poster' ? 'rounded-none' : 'rounded-full'
              }`}
              style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            />

            {query && (
              <button
                type="button"
                onClick={clearEverything}
                title="Limpiar búsqueda y pantalla"
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-white/10 opacity-70 hover:opacity-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loadingResolve || !query.trim()}
            className="theme-btn-primary px-6 py-4 text-sm flex items-center gap-2 shrink-0 shadow-lg"
          >
            {loadingResolve ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando...</span>
              </>
            ) : (
              <span>{isSpotifyUrl(query) ? 'Extraer Spotify' : 'Explorar'}</span>
            )}
          </button>
        </form>

        {/* LIVE TYPEAHEAD DROPDOWN WITH LARGE COVERS & CIRCULAR ARTIST PORTRAITS */}
        {showDropdown && (loadingSuggest || suggestions) && (
          <div className="absolute left-0 right-0 top-full mt-3 rounded-3xl p-5 z-40 max-h-[76vh] overflow-y-auto theme-dropdown animate-menu-origin">
            {loadingSuggest && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="space-y-2">
                    <div className="aspect-square rounded-2xl skeleton-shimmer" />
                    <div className="h-3 w-3/4 rounded skeleton-shimmer" />
                  </div>
                ))}
              </div>
            )}

            {!loadingSuggest && suggestions && (
              <div className="space-y-6">
                {/* 1. Artists Row: Large Circular Portraits (like Spotify Popular Artists!) */}
                {suggestions.artists?.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-70">
                      <User className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                      <span>Artistas — Haz clic para abrir discografía completa</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {suggestions.artists.map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => handleSelectArtist(art)}
                          className="group flex flex-col items-center p-3.5 rounded-2xl hover:bg-white/5 transition text-center"
                        >
                          {art.picture ? (
                            <img
                              src={art.picture}
                              alt={art.name}
                              className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover shadow-xl group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full theme-surface flex items-center justify-center">
                              <User className="w-8 h-8 opacity-50" />
                            </div>
                          )}
                          <p className="text-sm font-bold mt-2.5 truncate w-full">{art.name}</p>
                          <span
                            className="text-[11px] opacity-70 group-hover:opacity-100 mt-0.5"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            Ver álbumes y singles →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Albums & Songs Columns with Large High-Res Covers */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-70">
                      <Disc className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                      <span>Álbumes / CDs</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(suggestions.albums || []).map((alb) => (
                        <button
                          key={alb.id}
                          type="button"
                          onClick={() => handleSelectAlbum(alb)}
                          className="group flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-white/5 transition text-left"
                        >
                          <img
                            src={alb.cover}
                            alt={alb.title}
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 shadow-lg group-hover:scale-105 transition-transform"
                          />
                          <div className="min-w-0 flex-1">
                            <span
                              className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md theme-elevated"
                              style={{ color: 'var(--accent-primary)' }}
                            >
                              {recordTypeLabel(alb.recordType)}
                            </span>
                            <p className="text-sm font-bold truncate mt-1">{alb.title}</p>
                            <p className="text-xs truncate opacity-70">{alb.artist}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-70">
                      <Music2 className="w-4 h-4 text-sky-400" />
                      <span>Canciones</span>
                    </div>
                    <div className="space-y-2">
                      {(suggestions.tracks || []).map((trk) => (
                        <button
                          key={trk.id}
                          type="button"
                          onClick={() => handleSelectTrack(trk)}
                          className="group w-full flex items-center gap-3.5 p-2 rounded-2xl hover:bg-white/5 transition text-left"
                        >
                          <img
                            src={trk.cover}
                            alt={trk.title}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 shadow-md group-hover:scale-105 transition-transform"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate">{trk.title}</p>
                            <p className="text-xs truncate opacity-70">
                              {trk.artist} {trk.durationMs ? `• ${formatSec(trk.durationMs)}` : ''}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* FULL-WIDTH VISUAL ARTIST DISCOGRAPHY WITH ALBUM / SINGLE / EP FILTER TABS */}
      {artistAlbums && (
        <section className="space-y-6 animate-reveal">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-4 border-b"
               style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex items-center gap-5">
              {artistAlbums.artist.picture ? (
                <img
                  src={artistAlbums.artist.picture}
                  alt={artistAlbums.artist.name}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover shadow-2xl shrink-0"
                />
              ) : (
                <div className="w-24 h-24 rounded-full theme-surface flex items-center justify-center shrink-0">
                  <User className="w-10 h-10 opacity-50" />
                </div>
              )}
              <div>
                <span className="text-xs font-mono uppercase tracking-widest opacity-65">
                  DISCOGRAFÍA COMPLETA
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold mt-0.5">
                  {artistAlbums.artist.name}
                </h2>
                <p className="text-xs sm:text-sm opacity-70 mt-1">
                  {artistAlbums.albums.length} lanzamientos encontrados • Elige tipo de publicación abajo
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setArtistAlbums(null)}
              className="self-start md:self-center px-4 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-100 opacity-80"
            >
              ✕ Cerrar discografía
            </button>
          </div>

          {/* Sliding Filter Tabs: Todos | Álbumes | Singles | EPs | Recopilatorios */}
          <div className="flex flex-wrap items-center gap-2">
            {RECORD_FILTERS.map((f) => {
              const count =
                f.id === 'all'
                  ? artistAlbums.albums.length
                  : artistAlbums.albums.filter((a) => normalizeRecordCategory(a.recordType) === f.id).length;

              if (f.id !== 'all' && count === 0) return null;
              const active = discFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDiscFilter(f.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                    active ? 'theme-btn-primary animate-elastic shadow-md' : 'theme-surface opacity-75 hover:opacity-100'
                  }`}
                >
                  <span>{f.label}</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/20">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Large Cover Art Grid (Spotify / Melodies / Bepop style!) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
            {filteredDiscography.map((alb) => (
              <button
                key={`${alb.source}-${alb.id}`}
                type="button"
                onClick={() => handleSelectAlbum(alb)}
                className="group text-left space-y-2.5 focus:outline-none transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-2xl shadow-lg bg-black/20">
                  {alb.cover ? (
                    <img
                      src={alb.cover}
                      alt={alb.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center theme-surface">
                      <Disc className="w-12 h-12 opacity-40" />
                    </div>
                  )}

                  {/* Hover Play / Load Disc Floating Badge */}
                  <div
                    className="absolute bottom-3 right-3 w-11 h-11 rounded-full flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-on-primary)'
                    }}
                  >
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>

                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold backdrop-blur-md bg-black/65 text-white">
                    {recordTypeLabel(alb.recordType)}
                  </span>
                </div>

                <div>
                  <h4 className="font-bold text-sm leading-snug line-clamp-2 group-hover:underline">
                    {alb.title}
                  </h4>
                  <p className="text-xs opacity-65 mt-0.5 font-mono">
                    {alb.year || 'Lanzamiento'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Batch & CSV Modal */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="theme-dropdown w-full max-w-2xl rounded-3xl p-6 space-y-4 animate-menu-origin">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  Importador Universal por Lotes y Mega-Playlists (+100 temas)
                </h3>
                <p className="text-xs opacity-75 mt-0.5">
                  Pega varios enlaces de Spotify, una lista &quot;Artista - Canción&quot; línea por línea, o un CSV de Exportify.
                </p>
              </div>
              <button
                onClick={() => setShowBatchModal(false)}
                className="p-2 rounded-full theme-surface"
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
Pink Floyd - Time`}
              className="w-full p-4 rounded-2xl text-xs font-mono theme-surface focus:outline-none focus:ring-2"
              style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            />

            <div className="flex items-center justify-between gap-3">
              <label className="px-4 py-2.5 rounded-full text-xs font-semibold theme-surface cursor-pointer hover:opacity-90">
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
                  className="px-4 py-2.5 rounded-full text-xs font-semibold theme-surface"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleProcessBatch}
                  disabled={loadingResolve || !batchText.trim()}
                  className="theme-btn-primary px-5 py-2.5 text-xs flex items-center gap-2"
                >
                  {loadingResolve ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>Cargar Lote</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
