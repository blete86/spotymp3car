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
  Play,
  ArrowUpDown,
  ListMusic,
  CheckSquare,
  Square,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  BadgeCheck,
  Upload
} from 'lucide-react';
import { useApp, isNoisyBonusTrack } from '../context/AppContext';
import { getThemeMeta } from '../utils/themes';

const RECORD_FILTERS = [
  { id: 'playlist', label: 'PlayList' },
  { id: 'all', label: 'Todos' },
  { id: 'album', label: 'Álbumes' },
  { id: 'single', label: 'Singles' },
  { id: 'ep', label: 'EPs' },
  { id: 'compile', label: 'Recopilatorios / Otros' }
];

const SORT_OPTIONS = [
  { id: 'date-desc', label: 'Fecha (Más recientes)' },
  { id: 'date-asc', label: 'Fecha (Más antiguos)' },
  { id: 'name-asc', label: 'Nombre (A → Z)' },
  { id: 'name-desc', label: 'Nombre (Z → A)' }
];

function parseExportifyCsv(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const splitCsvLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if ((ch === ',' || ch === ';') && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').toLowerCase());
  const tIdx = headers.findIndex(
    (h) => h.includes('track name') || h === 'title' || h === 'cancion' || h === 'nombre'
  );
  const aIdx = headers.findIndex((h) => h.includes('artist name') || h === 'artist' || h === 'artista');
  if (tIdx === -1 || aIdx === -1) return null;

  const alIdx = headers.findIndex((h) => h.includes('album name') || h === 'album');
  const dIdx = headers.findIndex((h) => h.includes('duration'));
  const imgIdx = headers.findIndex((h) => h.includes('image') || h.includes('cover'));
  const uriIdx = headers.findIndex((h) => h.includes('track uri') || h.includes('track id'));

  const tracks = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const title = cols[tIdx];
    if (!title) continue;
    const rawUri = uriIdx >= 0 ? cols[uriIdx] || '' : '';
    const spMatch = rawUri.match(/([a-zA-Z0-9]{22})/);
    const spId = spMatch ? spMatch[1] : '';
    const hasImg = imgIdx >= 0 && cols[imgIdx];

    tracks.push({
      id: spId || `csv-${Date.now()}-${i}`,
      spotifyTrackId: spId,
      trackNumber: tracks.length + 1,
      title,
      artist: (cols[aIdx] || '').replace(/;/g, ', '),
      album: alIdx >= 0 ? cols[alIdx] : '',
      durationMs: dIdx >= 0 ? parseInt(cols[dIdx], 10) || 0 : 0,
      cover: hasImg ? cols[imgIdx] : '',
      needsCoverHydration: !hasImg
    });
  }
  return tracks;
}

function SourceMiniBadge({ source = 'deezer' }) {
  const s = String(source || 'deezer').toLowerCase();
  if (s === 'spotify') {
    return (
      <span
        title="Origen: Spotify"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0"
      >
        <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24">
          <path d="M12 1C5.9 1 1 5.9 1 12s4.9 11 11 11 11-4.9 11-11S18.1 1 12 1zm5.1 15.9c-.2.3-.6.4-.9.2-2.5-1.5-5.7-1.9-9.4-1-.4.1-.7-.2-.8-.5-.1-.4.2-.7.5-.8 4.1-.9 7.6-.5 10.4 1.2.3.2.4.6.2.9zm1.3-3c-.3.4-.8.5-1.2.3-2.9-1.8-7.3-2.3-10.7-1.3-.5.1-1-.1-1.1-.6-.1-.5.1-1 .6-1.1 3.9-1.2 8.8-.6 12.1 1.5.4.2.5.8.3 1.2zm.1-3.1C15 8.7 9.3 8.5 6 9.5c-.6.2-1.2-.2-1.3-.7-.2-.6.2-1.2.7-1.3 3.8-1.2 10.1-.9 14.1 1.5.5.3.7 1 .4 1.5-.3.4-1 .6-1.4.3z" />
        </svg>
        <span>Spotify</span>
      </span>
    );
  }
  if (s === 'itunes') {
    return (
      <span
        title="Origen: Apple Music / iTunes"
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/15 text-rose-300 border border-rose-500/25 shrink-0"
      >
        <span>♫ iTunes</span>
      </span>
    );
  }
  return (
    <span
      title="Origen: Catálogo Deezer"
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/15 text-purple-300 border border-purple-500/25 shrink-0"
    >
      <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24">
        <rect x="2" y="13" width="3.5" height="8" rx="1" />
        <rect x="7.5" y="8" width="3.5" height="13" rx="1" />
        <rect x="13" y="4" width="3.5" height="17" rx="1" />
        <rect x="18.5" y="10" width="3.5" height="11" rx="1" />
      </svg>
      <span>Deezer</span>
    </span>
  );
}

export default function SearchBar() {
  const {
    theme,
    config,
    setConfig,
    workerFetch,
    coverUrlCache,
    lookupCachedCoverUrl,
    rememberCoverUrls,
    lookupResolvedYtMatch,
    lookupCachedTrackMeta,
    propagateTrackMetadata,
    currentCollection,
    setCurrentCollection,
    artistView,
    setArtistView,
    discFilter,
    setDiscFilter,
    setLoadingCollection,
    workspaceResetTick,
    pushNavCheckpoint,
    recordHistory,
    showToast
  } = useApp();

  const meta = getThemeMeta(theme);

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState(null);
  const [exploreResults, setExploreResults] = useState(null);
  const [exploreTab, setExploreTab] = useState('all');
  const [discSort, setDiscSort] = useState('date-desc');
  const [selectedSingleIds, setSelectedSingleIds] = useState([]);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [loadingResolve, setLoadingResolve] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showMultiModal, setShowMultiModal] = useState(false);
  const [multiText, setMultiText] = useState('');
  const [multiPlaylistUrl, setMultiPlaylistUrl] = useState('');
  const [multiCustomTitle, setMultiCustomTitle] = useState('');
  const [csvDragOver, setCsvDragOver] = useState(false);
  const csvFileInputRef = useRef(null);

  const abortRef = useRef(null);
  const containerRef = useRef(null);
  const trackListAnchorRef = useRef(null);

  useEffect(() => {
    if (workspaceResetTick > 0) {
      setQuery('');
      setSuggestions(null);
      setExploreResults(null);
      setSelectedSingleIds([]);
      setShowDropdown(false);
    }
  }, [workspaceResetTick]);

  // Subrequest-Safe Background Micro-Batch Hydrator (BATCH = 8 -> stays strictly under Cloudflare's 50-subrequest limit!)
  // Runs quietly in the background, saves results into ultra-compact `trackMetaCache`, and NEVER loops infinitely or throws errors!
  useEffect(() => {
    if (!currentCollection?.tracks?.length) return;
    const pendingTracks = currentCollection.tracks.filter(
      (t) => !t.metaChecked && (t.needsCoverHydration || !t.year || !t.genre)
    );
    if (!pendingTracks.length) return;

    let cancelled = false;
    const colId = currentCollection.id;

    const makeCacheKey = (t) =>
      t.spotifyTrackId
        ? `sp:${t.spotifyTrackId}`
        : `q:${(t.artist || '').toLowerCase().trim()}::${(t.title || '').toLowerCase().trim()}`;

    // 1. Synchronous 0ms pass from local caches (`trackMetaCache` & `coverUrlCache`)
    const instantMetaUpdates = {};
    const networkNeeded = [];

    for (const t of pendingTracks) {
      const ck = makeCacheKey(t);
      const cachedMeta = lookupCachedTrackMeta(t.artist, t.title);
      const cachedCov = coverUrlCache[ck] || cachedMeta?.cover || '';
      const y = t.year || cachedMeta?.year || '';
      const g = t.genre || cachedMeta?.genre || '';
      const done = Boolean(cachedMeta?.checked || (y && g));

      if (cachedCov || y || g || done) {
        instantMetaUpdates[t.id] = {
          cover: cachedCov,
          year: y,
          genre: g,
          metaChecked: done,
          needsCoverHydration: !done
        };
      }
      if (!done) {
        networkNeeded.push(t);
      }
    }

    if (Object.keys(instantMetaUpdates).length > 0) {
      setCurrentCollection((prev) => {
        if (!prev || prev.id !== colId) return prev;
        return {
          ...prev,
          tracks: prev.tracks.map((trk) => {
            const hit = instantMetaUpdates[trk.id];
            if (!hit) return trk;
            return {
              ...trk,
              cover: hit.cover || trk.cover,
              year: trk.year || hit.year || '',
              genre: trk.genre || hit.genre || '',
              metaChecked: hit.metaChecked,
              needsCoverHydration: hit.needsCoverHydration
            };
          })
        };
      });
    }

    if (!networkNeeded.length) return;

    // 2. Micro-batch background worker requests (8 tracks per batch = ~20 subrequests, 0 Cloudflare truncation!)
    (async () => {
      const BATCH = 8;
      let consecutiveFailures = 0;

      for (let i = 0; i < networkNeeded.length; i += BATCH) {
        if (cancelled || consecutiveFailures >= 3) break;
        const slice = networkNeeded.slice(i, i + BATCH);
        const payloadSlice = slice.map((t) => ({
          id: t.id,
          spotifyTrackId: t.spotifyTrackId || '',
          title: t.title,
          artist: t.artist,
          year: t.year || '',
          genre: t.genre || ''
        }));

        let res = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          if (cancelled) break;
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 9000);
          try {
            res = await workerFetch('/api/covers/hydrate', {
              method: 'POST',
              body: JSON.stringify({ tracks: payloadSlice }),
              signal: controller.signal
            });
            clearTimeout(timer);
            consecutiveFailures = 0;
            break;
          } catch {
            clearTimeout(timer);
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 450));
            } else {
              consecutiveFailures += 1;
            }
          }
        }

        if (cancelled) break;

        const map = res?.covers || {};
        const metaMap = res?.meta || {};
        const toCache = {};
        const metaByNormKey = {};

        for (const item of slice) {
          const cov = map[item.id] || metaMap[item.id]?.cover || '';
          if (cov) {
            toCache[makeCacheKey(item)] = cov;
            toCache[`id:${item.id}`] = cov;
          }
          const mInfo = metaMap[item.id];
          const nk = `${(item.artist || '').trim().toLowerCase()}::${(item.title || '').trim().toLowerCase()}`;
          // Even if the Worker found no genre/year in any catalog, mark `checked: true` so it NEVER loops forever!
          metaByNormKey[nk] = {
            cover: cov,
            year: mInfo?.year || item.year || '',
            genre: mInfo?.genre || item.genre || '',
            checked: res ? Boolean(mInfo?.checked ?? true) : true
          };
        }

        if (Object.keys(toCache).length > 0) {
          rememberCoverUrls(toCache);
        }
        propagateTrackMetadata(metaByNormKey);

        // Gentle 220ms pause between micro-batches so UI & audio streaming stay 100% lag-free
        if (i + BATCH < networkNeeded.length) {
          await new Promise((r) => setTimeout(r, 220));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentCollection?.id, workerFetch, setCurrentCollection]); // eslint-disable-line

  // Non-blocking background Discography Hydration for Spotify Artist URLs:
  // Artist's top songs appear immediately, and discography albums/count populate silently right afterward!
  useEffect(() => {
    if (!artistView?.needsDiscographyHydration || !artistView?.artist?.name) return;
    let cancelled = false;
    const artName = artistView.artist.name;

    (async () => {
      try {
        const discData = await workerFetch(
          `/api/catalog/artist?name=${encodeURIComponent(artName)}`
        );
        if (cancelled) return;
        const albums = discData.albums || [];
        const hiResPic = discData.picture || '';
        if (hiResPic) {
          rememberCoverUrls({ [`art:${artName.toLowerCase()}`]: hiResPic });
        }

        setArtistView((prev) => {
          if (!prev || prev.artist?.name !== artName) return prev;
          return {
            ...prev,
            artist: {
              ...prev.artist,
              picture: prev.artist.picture || hiResPic
            },
            albums,
            needsDiscographyHydration: false
          };
        });
      } catch {
        if (!cancelled) {
          setArtistView((prev) =>
            prev ? { ...prev, needsDiscographyHydration: false } : prev
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [artistView?.needsDiscographyHydration, artistView?.artist?.name, workerFetch, setArtistView, rememberCoverUrls]);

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
    pushNavCheckpoint({
      activeTab: 'workspace',
      currentCollection: null,
      artistView: null,
      discFilter: 'playlist'
    });
    setQuery('');
    setSuggestions(null);
    setExploreResults(null);
    setArtistView(null);
    setCurrentCollection(null);
    setSelectedSingleIds([]);
    setShowDropdown(false);
  };

  const buildCollectionObject = (collectionData) => {
    const cachedMainCover =
      (collectionData.id && coverUrlCache[`col:${collectionData.id}`]) ||
      collectionData.cover ||
      '';

    if (collectionData.id && cachedMainCover) {
      rememberCoverUrls({ [`col:${collectionData.id}`]: cachedMainCover });
    }

    const tracks = (collectionData.tracks || []).map((t, idx) => {
      const noisy = config.cleanStudioFilter && isNoisyBonusTrack(t.title);
      const fastCachedCover = lookupCachedCoverUrl(t);
      const initialCover = fastCachedCover || t.cover || cachedMainCover || '';
      const stillNeedsHydration = fastCachedCover ? false : Boolean(t.needsCoverHydration);

      const trackArtist = t.artist || collectionData.artist || 'Artista';
      const cachedYtMatch = t.ytMatch || lookupResolvedYtMatch(trackArtist, t.title) || null;
      const cachedMeta = lookupCachedTrackMeta(trackArtist, t.title);
      const trackYear = t.year || cachedMeta?.year || collectionData.year || '';
      const trackGenre = t.genre || cachedMeta?.genre || collectionData.genre || '';
      const alreadyChecked = Boolean(t.metaChecked || cachedMeta?.checked || (trackYear && trackGenre));
      const initialFinalCover = fastCachedCover || cachedMeta?.cover || t.cover || cachedMainCover || '';
      const needsMetaHydration = !alreadyChecked && (stillNeedsHydration || !trackYear || !trackGenre);

      return {
        id: t.id || `trk-${Date.now()}-${idx}`,
        spotifyTrackId: t.spotifyTrackId || '',
        trackNumber: t.trackNumber || idx + 1,
        title: t.title,
        artist: trackArtist,
        album: t.album || collectionData.title || '',
        year: trackYear,
        genre: trackGenre,
        metaChecked: alreadyChecked,
        durationMs: t.durationMs || 0,
        cover: initialFinalCover,
        needsCoverHydration: needsMetaHydration,
        selected: !noisy,
        noisyFlag: noisy,
        ytMatch: cachedYtMatch,
        alternatives: t.alternatives?.length ? t.alternatives : cachedYtMatch?.alternatives || [],
        matchStatus: cachedYtMatch ? 'matched' : 'idle'
      };
    });

    return {
      id: collectionData.id || `col-${Date.now()}`,
      title: collectionData.title || 'Selección Musical',
      artist: collectionData.artist || '',
      year: collectionData.year || '',
      genre: collectionData.genre || '',
      cover: cachedMainCover || tracks[0]?.cover || '',
      sourceType: collectionData.sourceType || 'CD / Álbum',
      truncatedNote: collectionData.truncatedNote || '',
      fromArtistDiscography: Boolean(collectionData.fromArtistDiscography),
      isArtistPrimaryPlaylist: Boolean(collectionData.isArtistPrimaryPlaylist),
      tracks
    };
  };

  const loadIntoWorkspace = (collectionData, keepArtistHeader = false) => {
    const nextArt = keepArtistHeader ? artistView : null;
    const col = buildCollectionObject({
      ...collectionData,
      fromArtistDiscography: keepArtistHeader
    });

    pushNavCheckpoint({
      activeTab: 'workspace',
      currentCollection: col,
      artistView: nextArt,
      discFilter
    });

    setExploreResults(null);
    if (!keepArtistHeader) {
      setArtistView(null);
    }
    setCurrentCollection(col);

    recordHistory({
      id: col.id,
      title: col.artist && col.artist !== col.title ? `${col.artist} — ${col.title}` : col.title,
      subtitle: `${col.tracks.length} pistas (${col.sourceType})`,
      cover: col.cover,
      trackCount: col.tracks.length,
      status: 'searched',
      payload: {
        id: col.id,
        packageName:
          col.artist && col.artist !== 'Spotify Playlist' && col.artist !== col.title
            ? `${col.artist} - ${col.title}${col.year ? ` (${col.year})` : ''}`
            : col.title,
        cover: col.cover,
        rawCollection: col
      }
    });
    setShowDropdown(false);
  };

  const activateArtistPlaylistTab = (artViewObj) => {
    if (!artViewObj) return;
    const nextCol = artViewObj.playlistCollection || null;
    pushNavCheckpoint({
      activeTab: 'workspace',
      currentCollection: nextCol,
      artistView: artViewObj,
      discFilter: 'playlist'
    });
    setDiscFilter('playlist');
    setCurrentCollection(nextCol);
  };

  const handleSelectDiscFilter = (nextFilter) => {
    const nextCol = nextFilter === 'playlist' ? artistView?.playlistCollection || null : null;
    pushNavCheckpoint({
      activeTab: 'workspace',
      currentCollection: nextCol,
      artistView,
      discFilter: nextFilter
    });
    setDiscFilter(nextFilter);
    setSelectedSingleIds([]);
    setCurrentCollection(nextCol);
  };

  // Return from an opened Artist Album/EP/Single back to the Artist's Discography Grid
  const handleBackToArtistGrid = () => {
    pushNavCheckpoint({
      activeTab: 'workspace',
      currentCollection: null,
      artistView,
      discFilter
    });
    setCurrentCollection(null);
  };

  // Clicking any Album, EP, or Single inside an Artist's Discography (or Autocomplete) loads its tracks & switches into the Album/Single view!
  // Click on any Playlist (Spotify or Deezer) from Typeahead Dropdown or Full Explore Results!
  const handleSelectPlaylist = async (pl) => {
    setLoadingResolve(true);
    setLoadingCollection(true);
    setShowDropdown(false);
    setExploreResults(null);
    try {
      const data = await workerFetch(
        `/api/catalog/playlist?id=${encodeURIComponent(pl.id)}&source=${encodeURIComponent(pl.source || 'deezer')}`
      );
      loadIntoWorkspace(data, false);
      showToast(
        `Playlist "${data.title}" cargada (${data.tracks?.length || 0} canciones)`,
        'success'
      );
    } catch (err) {
      showToast(`Error al abrir la playlist: ${err.message}`, 'error');
    } finally {
      setLoadingResolve(false);
      setLoadingCollection(false);
    }
  };

  const handleSelectAlbum = async (album, fromArtistGrid = false) => {
    setLoadingResolve(true);
    setLoadingCollection(true);
    setShowDropdown(false);
    try {
      let data = null;
      try {
        data = await workerFetch(
          `/api/catalog/album?id=${encodeURIComponent(album.id)}&source=${album.source || 'deezer'}`
        );
      } catch {
        // Fallback search by Artist + Album Title if catalog ID failed
        const artistHint = album.artist || artistView?.artist?.name || '';
        const ac = await workerFetch(
          `/api/autocomplete?q=${encodeURIComponent(`${artistHint} ${album.title}`.trim())}`
        );
        if (ac.albums?.length) {
          data = await workerFetch(
            `/api/catalog/album?id=${encodeURIComponent(ac.albums[0].id)}&source=${ac.albums[0].source || 'deezer'}`
          );
        } else if (ac.tracks?.length) {
          data = {
            id: `single-fb-${album.id}`,
            title: album.title,
            artist: artistHint,
            year: album.year || '',
            cover: album.cover || ac.tracks[0].cover,
            sourceType: album.recordType === 'single' ? 'Single' : 'Álbum',
            tracks: [{ ...ac.tracks[0], trackNumber: 1 }]
          };
        }
      }

      if (!data || !data.tracks?.length) {
        // Guaranteed Single fallback so clicking a Single NEVER silently fails!
        const artistHint = album.artist || artistView?.artist?.name || 'Artista';
        data = {
          id: `single-direct-${album.id}`,
          title: album.title,
          artist: artistHint,
          year: album.year || '',
          cover: album.cover || '',
          sourceType: 'Single',
          tracks: [
            {
              id: `trk-${album.id}`,
              trackNumber: 1,
              title: album.title,
              artist: artistHint,
              album: album.title,
              cover: album.cover || '',
              durationMs: 0
            }
          ]
        };
      }

      loadIntoWorkspace(data, fromArtistGrid);
      setTimeout(() => {
        trackListAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    } catch (err) {
      showToast(`Error al abrir "${album.title}": ${err.message}`, 'error');
    } finally {
      setLoadingResolve(false);
      setLoadingCollection(false);
    }
  };

  // Toggle multi-selection of Singles inside Artist Discography
  const toggleSingleSelection = (e, singleObj) => {
    e.stopPropagation();
    const key = `${singleObj.source}-${singleObj.id}`;
    setSelectedSingleIds((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  // Load multiple selected Singles together as a playable/downloadable TrackList!
  const handleLoadSelectedSingles = () => {
    if (!artistView || !selectedSingleIds.length) return;
    const chosen = artistView.albums.filter((a) =>
      selectedSingleIds.includes(`${a.source}-${a.id}`)
    );
    if (!chosen.length) return;

    const artistName = artistView.artist?.name || 'Artista';
    const singleTracks = chosen.map((s, idx) => ({
      id: `sel-single-${s.id}-${idx}`,
      trackNumber: idx + 1,
      title: s.title.replace(/\s*-\s*Single$/i, '').trim(),
      artist: artistName,
      album: s.title,
      cover: s.cover || artistView.artist?.picture || '',
      durationMs: 0
    }));

    loadIntoWorkspace(
      {
        id: `singles-pack-${Date.now()}`,
        title: `${artistName} — Selección de Singles (${singleTracks.length})`,
        artist: artistName,
        cover: chosen[0]?.cover || artistView.artist?.picture || '',
        sourceType: 'Singles Seleccionados',
        tracks: singleTracks
      },
      true
    );
    setSelectedSingleIds([]);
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
    setSelectedSingleIds([]);
    try {
      const [discData, topTracksData] = await Promise.all([
        workerFetch(
          `/api/catalog/artist?id=${encodeURIComponent(artist.id)}&name=${encodeURIComponent(artist.name)}`
        ),
        workerFetch(`/api/autocomplete?q=${encodeURIComponent(artist.name)}`).catch(() => ({ tracks: [] }))
      ]);

      const topTracks = (topTracksData.tracks || []).map((t, idx) => ({
        ...t,
        trackNumber: idx + 1
      }));

      const plCol =
        topTracks.length > 0
          ? buildCollectionObject({
              id: `art-pl-${artist.id}`,
              title: `${artist.name} — Top Canciones`,
              artist: artist.name,
              cover: artist.picture || topTracks[0]?.cover || '',
              sourceType: 'PlayList Artista',
              isArtistPrimaryPlaylist: true,
              tracks: topTracks
            })
          : null;

      const nextArtistView = {
        artist,
        albums: discData.albums || [],
        playlistCollection: plCol
      };

      const startFilter = plCol ? 'playlist' : 'all';
      pushNavCheckpoint({
        activeTab: 'workspace',
        currentCollection: plCol,
        artistView: nextArtistView,
        discFilter: startFilter
      });

      setArtistView(nextArtistView);
      setDiscFilter(startFilter);
      setCurrentCollection(plCol);
    } catch (err) {
      showToast(`No se pudo cargar el artista: ${err.message}`, 'error');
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
      setSelectedSingleIds([]);
      try {
        const data = await workerFetch('/api/spotify/resolve', {
          method: 'POST',
          body: JSON.stringify({ url: raw })
        });

        if (data.artistAlbums) {
          const plCol =
            data.tracks && data.tracks.length > 0
              ? buildCollectionObject({
                  id: `${data.id}-playlist`,
                  title: `${data.artist} — Spotify PlayList`,
                  artist: data.artist,
                  cover: data.cover,
                  sourceType: 'Spotify PlayList Artista',
                  isArtistPrimaryPlaylist: true,
                  tracks: data.tracks
                })
              : null;

          const cachedArtPic =
            coverUrlCache[`art:${(data.artist || '').toLowerCase()}`] || data.cover || '';
          if (data.artist && cachedArtPic) {
            rememberCoverUrls({ [`art:${data.artist.toLowerCase()}`]: cachedArtPic });
          }

          const nextArtView = {
            artist: {
              name: data.artist,
              picture: cachedArtPic
            },
            albums: data.artistAlbums || [],
            needsDiscographyHydration: Boolean(data.needsDiscographyHydration),
            playlistCollection: plCol
          };

          const startFilter = plCol ? 'playlist' : 'all';
          pushNavCheckpoint({
            activeTab: 'workspace',
            currentCollection: plCol,
            artistView: nextArtView,
            discFilter: startFilter
          });

          setArtistView(nextArtView);
          setDiscFilter(startFilter);
          setCurrentCollection(plCol);

          if (plCol) {
            recordHistory({
              id: plCol.id,
              title: plCol.title,
              subtitle: `${plCol.tracks.length} canciones + ${data.artistAlbums.length} discos`,
              cover: data.cover,
              trackCount: plCol.tracks.length,
              status: 'searched',
              payload: {
                id: plCol.id,
                packageName: plCol.title,
                cover: data.cover,
                rawCollection: plCol
              }
            });
          }
          showToast(
            `${data.artist}: PlayList (${data.tracks?.length || 0} temas) y ${data.artistAlbums.length} lanzamientos`,
            'success'
          );
        } else {
          setArtistView(null);
          loadIntoWorkspace(data);
          showToast(`Cargadas ${data.tracks?.length || 0} canciones de Spotify`, 'success');
        }
      } catch (err) {
        showToast(`Error leyendo URL de Spotify: ${err.message}`, 'error');
      } finally {
        setLoadingResolve(false);
        setLoadingCollection(false);
      }
      return;
    }

    // Full Explore Search (Playlists + Albums + Songs + Artists) right on the canvas!
    setShowDropdown(false);
    setArtistView(null);
    setCurrentCollection(null);
    setLoadingResolve(true);
    try {
      const data = await workerFetch(`/api/autocomplete?q=${encodeURIComponent(raw)}&full=1`);
      setExploreResults({ query: raw, ...data });
      setExploreTab('all');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingResolve(false);
    }
  };

  const handleProcessMultiInput = async () => {
    const raw = multiText.trim();
    const optionalSpotifyUrl = multiPlaylistUrl.trim();
    if (!raw && !optionalSpotifyUrl) return;

    setLoadingResolve(true);
    try {
      let spMeta = null;
      if (optionalSpotifyUrl && isSpotifyUrl(optionalSpotifyUrl)) {
        try {
          spMeta = await workerFetch('/api/spotify/resolve', {
            method: 'POST',
            body: JSON.stringify({ url: optionalSpotifyUrl })
          });
        } catch {}
      }

      // Case 1: Exportify CSV (+100 / +500 tracks with per-track background cover hydration!)
      const csvTracks = raw ? parseExportifyCsv(raw) : null;
      if (csvTracks && csvTracks.length > 0) {
        let coverUrl = spMeta?.cover || csvTracks.find((t) => t.cover)?.cover || '';
        if (!coverUrl && csvTracks[0]) {
          try {
            const ac = await workerFetch(
              `/api/autocomplete?q=${encodeURIComponent(`${csvTracks[0].artist} ${csvTracks[0].title}`)}`
            );
            coverUrl = ac.tracks?.[0]?.cover || ac.albums?.[0]?.cover || '';
          } catch {}
        }

        const plTitle =
          multiCustomTitle.trim() ||
          spMeta?.title ||
          csvTracks[0]?.album ||
          `Spotify Playlist (${csvTracks.length} canciones)`;

        setArtistView(null);
        loadIntoWorkspace({
          id: spMeta?.id || `sp-csv-${Date.now()}`,
          title: plTitle,
          artist: spMeta?.artist || 'Spotify Playlist',
          cover: coverUrl,
          sourceType: 'Spotify Playlist',
          tracks: csvTracks.map((t) => ({
            ...t,
            cover: t.cover || coverUrl
          }))
        });

        setShowMultiModal(false);
        setMultiText('');
        setMultiPlaylistUrl('');
        setMultiCustomTitle('');
        showToast(`Spotify Playlist cargada completa (${csvTracks.length} canciones)`, 'success');
        return;
      }

      // Case 2: Only Spotify URL pasted
      if (!raw && spMeta) {
        setArtistView(null);
        loadIntoWorkspace({
          ...spMeta,
          title: multiCustomTitle.trim() || spMeta.title
        });
        setShowMultiModal(false);
        setMultiPlaylistUrl('');
        setMultiCustomTitle('');
        showToast(`Cargadas ${spMeta.tracks?.length || 0} canciones de Spotify`, 'success');
        return;
      }

      // Case 3: Multiple URLs or plain text lines
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const spotifyLinks = lines.filter((l) => isSpotifyUrl(l));
      const plainLines = lines.filter((l) => !isSpotifyUrl(l));
      let combinedTracks = [];
      let detectedTitle = multiCustomTitle.trim() || spMeta?.title || '';
      let detectedArtist = spMeta?.artist || '';
      let detectedCover = spMeta?.cover || '';
      let detectedType = spMeta?.sourceType || 'Spotify Playlist';
      let truncatedNote = '';

      for (const link of spotifyLinks) {
        const data = await workerFetch('/api/spotify/resolve', {
          method: 'POST',
          body: JSON.stringify({ url: link })
        });
        if (!detectedTitle && data.title) detectedTitle = data.title;
        if (!detectedCover && data.cover) detectedCover = data.cover;
        if (!detectedArtist && data.artist) detectedArtist = data.artist;
        if (data.sourceType) detectedType = data.sourceType;
        if (data.truncatedNote) truncatedNote = data.truncatedNote;
        combinedTracks.push(...(data.tracks || []));
      }

      plainLines.forEach((line, i) => {
        const parts = line.split(/\s+[-–—]\s+/);
        if (parts.length >= 2) {
          combinedTracks.push({
            id: `txt-${Date.now()}-${i}`,
            title: parts.slice(1).join(' - '),
            artist: parts[0],
            durationMs: 0,
            needsCoverHydration: true
          });
        } else {
          combinedTracks.push({
            id: `txt-${Date.now()}-${i}`,
            title: line,
            artist: '',
            durationMs: 0,
            needsCoverHydration: true
          });
        }
      });

      if (!detectedCover && combinedTracks[0]) {
        try {
          const ac = await workerFetch(
            `/api/autocomplete?q=${encodeURIComponent(`${combinedTracks[0].artist} ${combinedTracks[0].title}`)}`
          );
          detectedCover = ac.tracks?.[0]?.cover || ac.albums?.[0]?.cover || '';
        } catch {}
      }

      combinedTracks = combinedTracks.map((t, i) => ({
        ...t,
        trackNumber: i + 1,
        cover: t.cover || detectedCover
      }));

      setArtistView(null);
      loadIntoWorkspace({
        id: `multi-${Date.now()}`,
        title:
          detectedTitle ||
          (combinedTracks[0]?.title
            ? `${combinedTracks[0].artist || 'Selección'} — Playlist`
            : 'Selección Musical'),
        artist: detectedArtist || (spotifyLinks.length > 0 ? 'Spotify Playlist' : 'Varios Artistas'),
        cover: detectedCover,
        sourceType: spotifyLinks.length > 0 ? detectedType : 'Playlist Musical',
        truncatedNote,
        tracks: combinedTracks
      });

      setShowMultiModal(false);
      setMultiText('');
      setMultiPlaylistUrl('');
      setMultiCustomTitle('');
      showToast(`${combinedTracks.length} canciones cargadas`, 'success');
    } catch (err) {
      showToast(`Error al procesar las canciones: ${err.message}`, 'error');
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

  const filteredAndSortedDiscography = artistView
    ? [...artistView.albums]
        .filter((a) =>
          discFilter === 'all' || discFilter === 'playlist'
            ? true
            : normalizeRecordCategory(a.recordType) === discFilter
        )
        .sort((a, b) => {
          if (discSort === 'date-desc') {
            return (b.year || '0000').localeCompare(a.year || '0000') || a.title.localeCompare(b.title);
          }
          if (discSort === 'date-asc') {
            return (a.year || '9999').localeCompare(b.year || '9999') || a.title.localeCompare(b.title);
          }
          if (discSort === 'name-asc') {
            return (a.title || '').localeCompare(b.title || '', 'es', { sensitivity: 'base' });
          }
          if (discSort === 'name-desc') {
            return (b.title || '').localeCompare(a.title || '', 'es', { sensitivity: 'base' });
          }
          return 0;
        })
    : [];

  // Show discography grid ONLY when browsing a non-playlist tab AND no individual album/single is currently opened!
  const showingDiscographyGrid =
    artistView &&
    discFilter !== 'playlist' &&
    !(currentCollection && currentCollection.fromArtistDiscography);

  return (
    <div className="space-y-7" ref={containerRef}>
      {/* THEME-SPECIFIC HERO HEADERS */}
      {meta.layout === 'poster' && !artistView && !currentCollection && (
        <div className="pt-4 pb-2 text-center space-y-3 animate-reveal">
          <div
            className="inline-block px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.22em] border"
            style={{ borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }}
          >
            DIRECT AUDIO SOURCING &amp; DISPATCH
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-none tracking-tight">
            FULL ALBUMS.{' '}
            <span className="accent-gradient-text" style={{ color: 'var(--accent-primary)' }}>
              STUDIO MASTERS.
            </span>{' '}
            LIVE SYNC.
          </h1>
          <p className="text-xs sm:text-sm max-w-xl mx-auto opacity-75">
            Pega cualquier enlace de canción, álbum, playlist o artista de Spotify o explora discografías completas listas para escuchar o enviar a JDownloader.
          </p>
        </div>
      )}

      {meta.layout === 'floating' && !artistView && !currentCollection && (
        <div className="pt-4 pb-1 text-center space-y-2.5 animate-reveal">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Non-stop music sourcing,{' '}
            <span className="accent-gradient-text" style={{ color: 'var(--accent-primary)' }}>
              sin límites.
            </span>
          </h1>
          <p className="text-xs sm:text-sm opacity-70 max-w-lg mx-auto">
            Encuentra discos completos, sencillos o playlists de Spotify y escúchalos o sincronízalos en un clic.
          </p>
        </div>
      )}

      {meta.layout === 'sidebar' && !artistView && !currentCollection && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1 animate-reveal">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest opacity-60">
              ESTUDIO PERSONAL
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight mt-0.5">
              Toda tu música{' '}
              <span className="accent-gradient-text" style={{ color: 'var(--accent-primary)' }}>
                en un solo lugar
              </span>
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
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs opacity-80">
            <span>Prioridad:</span>
            <div className="inline-flex rounded-full p-0.5 theme-surface">
              <button
                type="button"
                title="Priorizar pistas de Audio Oficial / Edición CD al buscar en YouTube"
                onClick={() => setConfig((c) => ({ ...c, preferMode: 'audio' }))}
                className={`px-3 py-1 rounded-full flex items-center gap-1.5 text-xs font-semibold transition ${
                  config.preferMode === 'audio' ? 'theme-btn-primary animate-elastic' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" /> Audio CD
              </button>
              <button
                type="button"
                title="Priorizar Videoclips Oficiales al buscar en YouTube"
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
            title="Importar playlists de +100/+500 canciones con archivo CSV (Exportify) o pegar múltiples enlaces"
            onClick={() => setShowMultiModal(true)}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold theme-surface hover:opacity-95 flex items-center gap-1.5 transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>+100 CSV / Varias URLs</span>
          </button>
        </div>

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
              placeholder="Busca artista, álbum, canción o pega URL de Spotify (canción, álbum, playlist o artista)..."
              className={`sonar-search-input w-full pl-12 pr-11 py-4 text-sm sm:text-base theme-surface ${
                meta.layout === 'poster' ? 'rounded-none' : 'rounded-full'
              }`}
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
            title={isSpotifyUrl(query) ? 'Extraer canciones y metadatos desde el enlace de Spotify' : 'Explorar playlists, álbumes, canciones y artistas'}
            disabled={loadingResolve || !query.trim()}
            className="theme-btn-primary px-6 py-4 text-sm flex items-center gap-2 shrink-0 shadow-lg"
          >
            {loadingResolve ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Cargando...</span>
              </>
            ) : (
              <span>{isSpotifyUrl(query) ? 'Explorar Spotify' : 'Explorar'}</span>
            )}
          </button>
        </form>

        {/* LIVE TYPEAHEAD DROPDOWN (Playlists + Artistas + Álbumes + Canciones) */}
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
                {/* 1. PLAYLISTS / LISTAS ROW WITH ORIGIN MINI-BADGE & COMPACT SPOTIFY STATUS */}
                {(suggestions.playlists?.length > 0 || suggestions.spotifyPlaylistStatus === 'limited') && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-80">
                        <ListMusic className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                        <span>Playlists / Listas</span>
                      </div>

                      {suggestions.spotifyPlaylistStatus === 'limited' && (
                        <span
                          title="Spotify restringe las búsquedas de texto anónimas sin cuenta conectada desde servidores; te mostramos listas completas equivalentes de Deezer (puedes seguir pegando cualquier URL de playlist de Spotify directamente)."
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono opacity-75 theme-surface cursor-help"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          <span>Spotify texto limitado · listas vía Deezer</span>
                        </span>
                      )}
                    </div>

                    {suggestions.playlists?.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {suggestions.playlists.slice(0, 6).map((pl) => (
                          <button
                            key={`${pl.source}-${pl.id}`}
                            type="button"
                            title={`Abrir todas las canciones de la playlist "${pl.title}"`}
                            onClick={() => handleSelectPlaylist(pl)}
                            className="group flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/5 transition text-left"
                          >
                            {pl.cover ? (
                              <img
                                src={pl.cover}
                                alt={pl.title}
                                className="w-16 h-16 rounded-xl object-cover shrink-0 shadow-lg group-hover:scale-105 transition-transform"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-xl theme-surface flex items-center justify-center shrink-0">
                                <ListMusic className="w-6 h-6 opacity-50" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <SourceMiniBadge source={pl.source} />
                                {pl.trackCount > 0 && (
                                  <span className="text-[10px] font-mono opacity-65">
                                    {pl.trackCount} pistas
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm font-bold truncate">{pl.title}</p>
                              <p className="text-[11px] truncate opacity-65">{pl.owner}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs opacity-60">Sin listas directas para este término.</p>
                    )}
                  </div>
                )}

                {/* 2. ARTISTAS ROW */}
                {suggestions.artists?.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-70">
                      <User className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                      <span>Artistas — PlayList y Discografía completa</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {suggestions.artists.map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          title={`Ver canciones populares y discografía completa de ${art.name}`}
                          onClick={() => handleSelectArtist(art)}
                          className="group flex flex-col items-center p-3 rounded-2xl hover:bg-white/5 transition text-center"
                        >
                          {art.picture ? (
                            <img
                              src={art.picture}
                              alt={art.name}
                              className="w-20 h-20 rounded-full object-cover shadow-xl group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-20 h-20 rounded-full theme-surface flex items-center justify-center">
                              <User className="w-8 h-8 opacity-50" />
                            </div>
                          )}
                          <p className="text-sm font-bold mt-2 truncate w-full">{art.name}</p>
                          <span
                            className="text-[11px] opacity-70 group-hover:opacity-100 mt-0.5"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            Ver PlayList y discos →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. ÁLBUMES & CANCIONES */}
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
                          title={`Abrir pistas del lanzamiento "${alb.title}"`}
                          onClick={() => handleSelectAlbum(alb, false)}
                          className="group flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-white/5 transition text-left"
                        >
                          <img
                            src={alb.cover}
                            alt={alb.title}
                            className="w-16 h-16 rounded-xl object-cover shrink-0 shadow-lg group-hover:scale-105 transition-transform"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md theme-elevated"
                                style={{ color: 'var(--accent-primary)' }}
                              >
                                {recordTypeLabel(alb.recordType)}
                              </span>
                              <SourceMiniBadge source={alb.source} />
                            </div>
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
                          title={`Cargar canción "${trk.title}" de ${trk.artist}`}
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

      {/* FULL EXPLORE RESULTS CANVAS (Shown when pressing Enter / Explorar on e.g. "flamenco pop") */}
      {exploreResults && !artistView && !currentCollection && (
        <section className="space-y-6 animate-reveal">
          <div
            className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold">
                Resultados para &ldquo;{exploreResults.query}&rdquo;
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <p className="text-xs opacity-70">
                  Elige cualquier playlist, álbum, canción o artista para abrir todas sus pistas.
                </p>
                {exploreResults.spotifyPlaylistStatus === 'limited' && (
                  <span
                    title="Spotify limita búsquedas por texto sin cuenta iniciada desde servidores; mostrando playlists completas vía Deezer (las URLs pegadas de Spotify siguen funcionando directo)."
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono theme-surface opacity-80 cursor-help"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    <span>Spotify texto sin sesión limitado · listas vía Deezer</span>
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              title="Cerrar galería de resultados de búsqueda"
              onClick={() => setExploreResults(null)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold theme-surface opacity-80 hover:opacity-100"
            >
              ✕ Cerrar resultados
            </button>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'Todo' },
              { id: 'playlists', label: `Playlists / Listas (${exploreResults.playlists?.length || 0})` },
              { id: 'albums', label: `Álbumes (${exploreResults.albums?.length || 0})` },
              { id: 'tracks', label: `Canciones (${exploreResults.tracks?.length || 0})` },
              { id: 'artists', label: `Artistas (${exploreResults.artists?.length || 0})` }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                title={`Filtrar resultados por: ${t.label}`}
                onClick={() => setExploreTab(t.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                  exploreTab === t.id
                    ? 'theme-btn-primary animate-elastic shadow-md'
                    : 'theme-surface opacity-75 hover:opacity-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Playlists Grid */}
          {(exploreTab === 'all' || exploreTab === 'playlists') &&
            exploreResults.playlists?.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-2">
                  <ListMusic className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <span>Playlists y Listas</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {exploreResults.playlists.map((pl) => (
                    <button
                      key={`${pl.source}-${pl.id}`}
                      type="button"
                      title={`Abrir todas las canciones de la playlist "${pl.title}"`}
                            onClick={() => handleSelectPlaylist(pl)}
                      className="group text-left space-y-2 transition-transform duration-300 hover:-translate-y-1"
                    >
                      <div className="relative aspect-square w-full rounded-2xl overflow-hidden shadow-lg bg-black/20">
                        {pl.cover ? (
                          <img
                            src={pl.cover}
                            alt={pl.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center theme-surface">
                            <ListMusic className="w-10 h-10 opacity-40" />
                          </div>
                        )}
                        <div className="absolute top-2 left-2">
                          <SourceMiniBadge source={pl.source} />
                        </div>
                        <div
                          className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 accent-gradient-bg"
                          style={{
                            backgroundColor: 'var(--accent-primary)',
                            color: 'var(--accent-on-primary)'
                          }}
                        >
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>
                      <div>
                        <p className="font-bold text-xs sm:text-sm line-clamp-2 group-hover:underline">
                          {pl.title}
                        </p>
                        <p className="text-[11px] opacity-65 truncate">
                          {pl.owner} {pl.trackCount ? `· ${pl.trackCount} pistas` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Artists Grid */}
          {(exploreTab === 'all' || exploreTab === 'artists') &&
            exploreResults.artists?.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-2">
                  <User className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <span>Artistas</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                  {exploreResults.artists.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      title={`Ver canciones populares y discografía completa de ${art.name}`}
                          onClick={() => handleSelectArtist(art)}
                      className="group flex flex-col items-center p-3 rounded-2xl theme-surface hover:scale-[1.02] transition text-center"
                    >
                      {art.picture ? (
                        <img
                          src={art.picture}
                          alt={art.name}
                          loading="lazy"
                          className="w-24 h-24 rounded-full object-cover shadow-xl"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-full theme-elevated flex items-center justify-center">
                          <User className="w-8 h-8 opacity-50" />
                        </div>
                      )}
                      <p className="text-xs sm:text-sm font-bold mt-2.5 truncate w-full">{art.name}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Albums Grid */}
          {(exploreTab === 'all' || exploreTab === 'albums') &&
            exploreResults.albums?.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-2">
                  <Disc className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <span>Álbumes y Singles</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {exploreResults.albums.map((alb) => (
                    <button
                      key={alb.id}
                      type="button"
                      title={`Abrir pistas del lanzamiento "${alb.title}"`}
                          onClick={() => handleSelectAlbum(alb, false)}
                      className="group text-left space-y-2 transition-transform duration-300 hover:-translate-y-1"
                    >
                      <div className="relative aspect-square w-full rounded-2xl overflow-hidden shadow-lg bg-black/20">
                        <img
                          src={alb.cover}
                          alt={alb.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-2 left-2">
                          <SourceMiniBadge source={alb.source} />
                        </div>
                      </div>
                      <div>
                        <p className="font-bold text-xs sm:text-sm line-clamp-2 group-hover:underline">
                          {alb.title}
                        </p>
                        <p className="text-[11px] opacity-65 truncate">{alb.artist}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

          {/* Songs List */}
          {(exploreTab === 'all' || exploreTab === 'tracks') &&
            exploreResults.tracks?.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider opacity-80 flex items-center gap-2">
                  <Music2 className="w-4 h-4 text-sky-400" />
                  <span>Canciones</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {exploreResults.tracks.map((trk) => (
                    <button
                      key={trk.id}
                      type="button"
                      title={`Cargar canción "${trk.title}" de ${trk.artist}`}
                          onClick={() => handleSelectTrack(trk)}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-2xl theme-surface hover:opacity-95 text-left transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={trk.cover}
                          alt={trk.title}
                          loading="lazy"
                          className="w-12 h-12 rounded-xl object-cover shrink-0 shadow"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold truncate">{trk.title}</p>
                          <p className="text-[11px] opacity-65 truncate">
                            {trk.artist} {trk.durationMs ? `• ${formatSec(trk.durationMs)}` : ''}
                          </p>
                        </div>
                      </div>
                      <SourceMiniBadge source={trk.source} />
                    </button>
                  ))}
                </div>
              </div>
            )}
        </section>
      )}

      {/* ARTIST TABS & UNIFIED HEADER (Zero duplication: full round Playlist-sized Artist Header lives in TrackList on PlayList tab, and right here when browsing Discography Grid!) */}
      {artistView && (
        <section className="space-y-5 animate-reveal">
          {/* Filter Tabs + Back / Close Artist Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {RECORD_FILTERS.map((f) => {
                if (f.id === 'playlist') {
                  if (!artistView.playlistCollection) return null;
                  const active = discFilter === 'playlist' && !currentCollection?.fromArtistDiscography;
                  return (
                    <button
                      key="playlist"
                      type="button"
                      title="Mostrar las canciones principales en la PlayList del artista"
                      onClick={() => activateArtistPlaylistTab(artistView)}
                      className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                        active ? 'theme-btn-primary animate-elastic shadow-md' : 'theme-surface opacity-80 hover:opacity-100'
                      }`}
                    >
                      <ListMusic className="w-3.5 h-3.5" />
                      <span>PlayList</span>
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/20">
                        {artistView.playlistCollection.tracks.length}
                      </span>
                    </button>
                  );
                }

                const count =
                  f.id === 'all'
                    ? artistView.albums.length
                    : artistView.albums.filter((a) => normalizeRecordCategory(a.recordType) === f.id).length;

                if (f.id !== 'all' && count === 0 && !artistView.needsDiscographyHydration) return null;
                const active = discFilter === f.id && !currentCollection?.fromArtistDiscography;
                return (
                  <button
                    key={f.id}
                    type="button"
                    title={`Filtrar discografía del artista por: ${f.label}`}
                    onClick={() => handleSelectDiscFilter(f.id)}
                    className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                      active ? 'theme-btn-primary animate-elastic shadow-md' : 'theme-surface opacity-75 hover:opacity-100'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/20">
                      {artistView.needsDiscographyHydration && count === 0 ? '…' : count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showingDiscographyGrid && selectedSingleIds.length > 0 && (
                <button
                  type="button"
                  title="Cargar todos los singles marcados en una sola lista para escucharlos o buscar sus enlaces"
                  onClick={handleLoadSelectedSingles}
                  className="theme-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 shadow-lg animate-elastic"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Cargar Singles marcados ({selectedSingleIds.length})</span>
                </button>
              )}

              {showingDiscographyGrid && artistView.albums.length > 1 && (
                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full theme-surface text-xs">
                  <ArrowUpDown className="w-3.5 h-3.5 opacity-70" style={{ color: 'var(--accent-primary)' }} />
                  <span className="opacity-70 hidden sm:inline">Ordenar:</span>
                  <select
                    value={discSort}
                    onChange={(e) => setDiscSort(e.target.value)}
                    className="bg-transparent font-bold focus:outline-none cursor-pointer"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-neutral-900 text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {currentCollection && currentCollection.fromArtistDiscography && (
                <button
                  type="button"
                  title="Volver a la cuadrícula de lanzamientos del artista"
                  onClick={handleBackToArtistGrid}
                  className="theme-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 shadow-md"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver a {RECORD_FILTERS.find((r) => r.id === discFilter)?.label || 'Discografía'}</span>
                </button>
              )}

              <button
                type="button"
                title="Cerrar vista del artista y limpiar buscador"
                onClick={clearEverything}
                className="px-4 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-100 opacity-80"
              >
                ✕ Cerrar artista
              </button>
            </div>
          </div>

          {/* When browsing Todos/Álbumes/Singles/EPs grid (TrackList hidden), keep the same round w-36/w-48 PERFIL DE ARTISTA header visible! */}
          {showingDiscographyGrid && (
            <div
              className="flex flex-col sm:flex-row sm:items-center gap-6 pb-5 border-b"
              style={{ borderColor: 'var(--border-color)' }}
            >
              {artistView.artist.picture ? (
                <img
                  src={artistView.artist.picture}
                  alt={artistView.artist.name}
                  className="w-36 h-36 sm:w-48 sm:h-48 rounded-full object-cover shadow-2xl shrink-0 transition-transform duration-500 hover:scale-[1.02]"
                />
              ) : (
                <div className="w-36 h-36 sm:w-48 sm:h-48 rounded-full theme-surface flex items-center justify-center shrink-0">
                  <User className="w-16 h-16 opacity-45" />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-[11px] font-mono font-bold uppercase px-3 py-1 rounded-full theme-elevated"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    PERFIL DE ARTISTA
                  </span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                  {artistView.artist.name}
                </h2>
                <p className="text-xs sm:text-sm opacity-75 font-medium">
                  {artistView.playlistCollection
                    ? `${artistView.playlistCollection.tracks.length} éxitos en PlayList • `
                    : ''}
                  {artistView.needsDiscographyHydration
                    ? 'Cargando discografía…'
                    : `${artistView.albums.length} publicaciones en discografía`}
                </p>
              </div>
            </div>
          )}

          {/* DISCOGRAPHY GRID (Hidden once an album/EP/single is clicked so TrackList shows cleanly right below!) */}
          {showingDiscographyGrid && (
            <div className="space-y-3">
              {discFilter === 'single' && (
                <p className="text-xs opacity-75">
                  💡 <strong>Modo Singles:</strong> Haz clic en cualquier portada para abrir ese single directamente, o marca varios con la casilla superior derecha para buscar sus enlaces de YouTube juntos.
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5 pt-1">
                {filteredAndSortedDiscography.map((alb) => {
                  const sKey = `${alb.source}-${alb.id}`;
                  const isSingle = normalizeRecordCategory(alb.recordType) === 'single';
                  const isChecked = selectedSingleIds.includes(sKey);

                  return (
                    <div
                      key={sKey}
                      onClick={() => handleSelectAlbum(alb, true)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSelectAlbum(alb, true);
                      }}
                      className={`group cursor-pointer text-left space-y-2.5 focus:outline-none transition-transform duration-300 hover:-translate-y-1 ${
                        isChecked ? 'ring-2 rounded-2xl p-1.5' : ''
                      }`}
                      style={{ '--tw-ring-color': 'var(--accent-primary)' }}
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

                        {/* Multi-select checkbox on Singles */}
                        {isSingle && (
                          <button
                            type="button"
                            onClick={(e) => toggleSingleSelection(e, alb)}
                            title={isChecked ? 'Desmarcar single' : 'Marcar single para lote'}
                            className="absolute top-2.5 right-2.5 p-1.5 rounded-xl backdrop-blur-md bg-black/65 text-white hover:scale-110 transition z-10"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                            ) : (
                              <Square className="w-4 h-4 opacity-80" />
                            )}
                          </button>
                        )}

                        <div
                          className="absolute bottom-3 right-3 w-11 h-11 rounded-full flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 accent-gradient-bg"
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
                          {alb.year || 'Abrir canciones →'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      <div ref={trackListAnchorRef} />

      {/* +100 CSV / MULTI-URL SPOTIFY PLAYLIST MODAL */}
      {showMultiModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="theme-dropdown w-full max-w-2xl rounded-3xl p-6 space-y-4 animate-menu-origin">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold">
                  Playlists Grandes de Spotify (+100 / +500 canciones) y Listas CSV
                </h3>
                <p className="text-xs opacity-75 mt-0.5">
                  Si una URL pública de Spotify corta en 100 temas por restricción sin cuenta Premium, expórtala gratis en 1 clic desde{' '}
                  <a
                    href="https://exportify.net/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-bold inline-flex items-center gap-0.5"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Exportify.net <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  y sube aquí su archivo <strong>.CSV</strong> para cargar las 200, 500 o +1.000 canciones con todas sus carátulas individuales HD.
                </p>
              </div>
              <button
                title="Cerrar ventana de importación CSV / múltiples URLs"
                onClick={() => setShowMultiModal(false)}
                className="p-2 rounded-full theme-surface shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold opacity-75 mb-1">
                  URL de la Playlist de Spotify (Extrae título y portada principal)
                </label>
                <input
                  type="url"
                  value={multiPlaylistUrl}
                  onChange={(e) => setMultiPlaylistUrl(e.target.value)}
                  placeholder="https://open.spotify.com/playlist/..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs theme-surface focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold opacity-75 mb-1">
                  Nombre personalizado (Opcional)
                </label>
                <input
                  type="text"
                  value={multiCustomTitle}
                  onChange={(e) => setMultiCustomTitle(e.target.value)}
                  placeholder="Ej: Mi Playlist Completa 2026"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs theme-surface focus:outline-none"
                />
              </div>
            </div>

            {/* Interactive Click & Drag-and-Drop CSV/TXT Zone! */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setCsvDragOver(true);
              }}
              onDragLeave={() => setCsvDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setCsvDragOver(false);
                const file = e.dataTransfer?.files?.[0];
                if (!file) return;
                if (!multiCustomTitle && file.name) {
                  setMultiCustomTitle(file.name.replace(/\.(csv|txt)$/i, '').replace(/_/g, ' '));
                }
                const reader = new FileReader();
                reader.onload = () => {
                  setMultiText(String(reader.result || ''));
                  showToast(`Archivo "${file.name}" cargado listo para procesar`, 'success');
                };
                reader.readAsText(file);
              }}
              onClick={() => csvFileInputRef.current?.click()}
              className={`p-5 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 ${
                csvDragOver ? 'theme-elevated scale-[1.01]' : 'theme-surface hover:opacity-95'
              }`}
              style={{ borderColor: csvDragOver ? 'var(--accent-primary)' : 'var(--border-color)' }}
            >
              <Upload className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
              <p className="text-xs sm:text-sm font-extrabold">
                Pincha aquí o arrastra y suelta tu archivo .CSV (Exportify) o .TXT
              </p>
              <p className="text-[11px] opacity-70">
                Soporta playlists de 200, 500 o +1.000 canciones con extracción automática de portadas individuales HD
              </p>
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!multiCustomTitle && file.name) {
                    setMultiCustomTitle(file.name.replace(/\.(csv|txt)$/i, '').replace(/_/g, ' '));
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    setMultiText(String(reader.result || ''));
                    showToast(`Archivo "${file.name}" cargado listo para procesar`, 'success');
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </div>

            <textarea
              rows={4}
              value={multiText}
              onChange={(e) => setMultiText(e.target.value)}
              placeholder="O pega aquí directamente el texto CSV, varias URLs de Spotify (una por línea) o canciones Artista - Título..."
              className="w-full p-3.5 rounded-2xl text-xs font-mono theme-surface focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-mono opacity-65">
                {multiText.trim()
                  ? `${multiText.trim().split(/\r?\n/).length} líneas listas para importar`
                  : 'Esperando archivo CSV arrastrado o enlaces...'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  title="Cancelar y cerrar ventana"
                  onClick={() => setShowMultiModal(false)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold theme-surface"
                >
                  Cancelar
                </button>
                <button
                  title="Procesar y cargar todas las canciones del CSV o listado"
                  onClick={handleProcessMultiInput}
                  disabled={loadingResolve || (!multiText.trim() && !multiPlaylistUrl.trim())}
                  className="theme-btn-primary px-5 py-2.5 text-xs flex items-center gap-2"
                >
                  {loadingResolve ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>Cargar Canciones</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
