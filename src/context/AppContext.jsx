import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { checkJDownloaderLocal, triggerDownload } from '../utils/jdownloader';
import {
  LEGACY_REMOVED_THEMES,
  COLOR_PRESETS,
  WALLPAPERS,
  getThemeMeta
} from '../utils/themes';
import {
  idbSet,
  idbGet,
  checkPersistenceStatus,
  requestPersistentStorage,
  estimateStorageUsage,
  cleanUnnecessaryStorage
} from '../utils/idbStorage';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  CONFIG: 'sonarsync_config_v1',
  CRATE: 'sonarsync_crate_v2',
  PLAYLISTS: 'sonarsync_mylists_v1',
  HISTORY: 'sonarsync_history_v1',
  THEME: 'sonarsync_theme_v3',
  THEME_MODES: 'sonarsync_theme_modes_v1',
  LEGACY_MODE: 'sonarsync_mode_v3',
  THEME_WALLPAPERS: 'sonarsync_theme_wallpapers_v2',
  LEGACY_WALLPAPER: 'sonarsync_wallpaper_v1',
  CUSTOM_WALLPAPERS: 'sonarsync_custom_wallpapers_idb_v1',
  THEME_DIMS: 'sonarsync_theme_dims_v1',
  LEGACY_DIM: 'sonarsync_wallpaper_dim_v2',
  SIDEBAR_GLASS: 'sonarsync_sidebar_glass_v1',
  THEME_COLORS: 'sonarsync_theme_colors_v1',
  COVER_URL_CACHE: 'sonarsync_cover_urls_v1',
  TRACK_META_CACHE: 'sonarsync_track_meta_v1',
  RESOLVED_URLS: 'sonarsync_resolved_urls_v1',
  PLAYBACK_SESSION: 'sonarsync_playback_session_v1',
  LAST_VIEW: 'sonarsync_last_view_v1',
  USER_STATS: 'sonarsync_user_stats_v1',
  QUOTA: 'sonarsync_quota_v3'
};

const DEFAULT_CONFIG = {
  workerUrl: '',
  accessKey: '',
  extraYoutubeKeys: [],
  pipedInstances: [
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.adminforge.de',
    'https://api.piped.private.coffee'
  ],
  preferMode: 'audio',
  cleanStudioFilter: true,
  numberedSubpackages: false,
  autoStartJD: true
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function isNoisyBonusTrack(title = '') {
  const pattern = /\b(commentary|track by track|voice memo|interview|live at|live from|live in|karaoke|instrumental version|sped up|slowed|reverb)\b/i;
  return pattern.test(title);
}

function updateDynamicFavicon(primaryHex, secondaryHex, bgHex) {
  try {
    const p = primaryHex || '#FF1E8A';
    const s = secondaryHex || '#00E5FF';
    const b = bgHex || '#090D16';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <defs>
        <linearGradient id="fg1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${p}"/>
          <stop offset="100%" stop-color="${s}"/>
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="112" height="112" rx="26" fill="${b}" stroke="url(#fg1)" stroke-width="4"/>
      <path d="M 21 44 A 42 42 0 0 1 97 40" stroke="url(#fg1)" stroke-width="7" stroke-linecap="round"/>
      <polygon points="101,46 89,42 98,32" fill="${s}"/>
      <path d="M 99 76 A 42 42 0 0 1 23 80" stroke="url(#fg1)" stroke-width="7" stroke-linecap="round"/>
      <polygon points="19,74 31,78 22,88" fill="${p}"/>
      <circle cx="60" cy="60" r="24" stroke="${s}" stroke-opacity="0.7" stroke-width="3"/>
      <circle cx="60" cy="60" r="14" stroke="${p}" stroke-opacity="0.85" stroke-width="3"/>
      <circle cx="60" cy="60" r="7.5" fill="url(#fg1)"/>
    </svg>`;
    const encoded = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    let link = document.querySelector("link[rel*='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = encoded;
  } catch {}
}

export function AppProvider({ children }) {
  const initialSavedView = React.useMemo(() => {
    try {
      const hs = window.history?.state;
      if (hs && hs.sonarCheckpoint && hs.activeTab) return hs;
    } catch {}
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.LAST_VIEW));
      if (raw && typeof raw === 'object') return raw;
    } catch {}
    return null;
  }, []);

  const [activeTab, setActiveTab] = useState(() => initialSavedView?.activeTab || 'workspace');

  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME) || localStorage.getItem('sonarsync_theme_v2');
    if (!saved || LEGACY_REMOVED_THEMES.includes(saved)) return 'melodies';
    return getThemeMeta(saved).id;
  });

  // Per-theme independent Dark/Light mode map!
  // Daylight defaults to 'light', while all other themes default to 'dark' — switching out of Daylight never pollutes other themes!
  const [themeModesMap, setThemeModesMap] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.THEME_MODES));
      if (saved && typeof saved === 'object') return saved;
    } catch {}
    return { daylight: 'light' };
  });

  const mode = themeModesMap[theme] || (theme === 'daylight' ? 'light' : 'dark');
  const setMode = useCallback(
    (nextOrUpdater) => {
      setThemeModesMap((prev) => {
        const cur = prev[theme] || (theme === 'daylight' ? 'light' : 'dark');
        const resolved = typeof nextOrUpdater === 'function' ? nextOrUpdater(cur) : nextOrUpdater;
        return { ...prev, [theme]: resolved };
      });
    },
    [theme]
  );

  // Per-theme independent wallpaper map: { [themeId]: wallpaperId }
  const [themeWallpapersMap, setThemeWallpapersMap] = useState(() => {
    try {
      const savedMap = JSON.parse(localStorage.getItem(STORAGE_KEYS.THEME_WALLPAPERS));
      if (savedMap && typeof savedMap === 'object') return savedMap;
      const legacySingle = localStorage.getItem(STORAGE_KEYS.LEGACY_WALLPAPER);
      if (legacySingle && legacySingle !== 'default') {
        return { [theme]: legacySingle };
      }
    } catch {}
    return {};
  });

  // Custom user-uploaded wallpapers (stored in IndexedDB)
  const [customWallpapers, setCustomWallpapers] = useState([]);

  const wallpaper = themeWallpapersMap[theme] || 'default';
  const setWallpaper = useCallback(
    (wallId) => {
      setThemeWallpapersMap((prev) => ({
        ...prev,
        [theme]: wallId
      }));
    },
    [theme]
  );

  // Per-theme independent dimming / smoky overlay map: { [themeId]: number (0..92) }
  const [themeDimsMap, setThemeDimsMap] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.THEME_DIMS));
      if (saved && typeof saved === 'object') return saved;
      const legacyRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_DIM);
      if (legacyRaw !== null) {
        const v = Number(legacyRaw);
        if (!isNaN(v) && v >= 0 && v <= 95) return { [theme]: v };
      }
    } catch {}
    return {};
  });

  const wallpaperDim = themeDimsMap[theme] !== undefined ? Number(themeDimsMap[theme]) : 52;
  const setWallpaperDim = useCallback(
    (val) => {
      setThemeDimsMap((prev) => ({
        ...prev,
        [theme]: Number(val)
      }));
    },
    [theme]
  );

  // Lightweight Text-URL-only Mini-Cover Cache
  const [coverUrlCache, setCoverUrlCache] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.COVER_URL_CACHE)) || {};
    } catch {
      return {};
    }
  });

  // Persistent Lightweight Track Metadata Dictionary (`{ "artist::title": { year, genre, cover } }`)
  const [trackMetaCache, setTrackMetaCache] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.TRACK_META_CACHE)) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRACK_META_CACHE, JSON.stringify(trackMetaCache));
      idbSet(STORAGE_KEYS.TRACK_META_CACHE, trackMetaCache);
    } catch {}
  }, [trackMetaCache]);

  const lookupCachedTrackMeta = useCallback(
    (artist = '', title = '') => {
      if (!title) return null;
      const k = `${String(artist || '').trim().toLowerCase()}::${String(title || '').trim().toLowerCase()}`;
      const entry = trackMetaCache[k];
      if (!entry) return null;
      const year = entry.y ?? entry.year ?? '';
      const genre = entry.g ?? entry.genre ?? '';
      const cover = entry.c ?? entry.cover ?? '';
      const checked = Boolean(entry.d || entry.checked || (year && genre));
      return { year, genre, cover, checked };
    },
    [trackMetaCache]
  );

  const lookupCachedCoverUrl = useCallback(
    (trk = {}) => {
      if (!trk) return '';
      if (trk.spotifyTrackId && coverUrlCache[`sp:${trk.spotifyTrackId}`]) {
        return coverUrlCache[`sp:${trk.spotifyTrackId}`];
      }
      if (trk.id && coverUrlCache[`id:${trk.id}`]) {
        return coverUrlCache[`id:${trk.id}`];
      }
      const a = (trk.artist || '').toLowerCase().trim();
      const t = (trk.title || '').toLowerCase().trim();
      if (t && coverUrlCache[`q:${a}::${t}`]) {
        return coverUrlCache[`q:${a}::${t}`];
      }
      return '';
    },
    [coverUrlCache]
  );

  const rememberCoverUrls = useCallback((newMap = {}) => {
    const entries = Object.entries(newMap).filter(([, url]) => Boolean(url));
    if (!entries.length) return;
    setCoverUrlCache((prev) => {
      const merged = { ...prev };
      for (const [k, u] of entries) {
        merged[k] = u;
      }
      const keys = Object.keys(merged);
      if (keys.length > 800) {
        const toDrop = keys.slice(0, keys.length - 800);
        for (const dk of toDrop) delete merged[dk];
      }
      try {
        localStorage.setItem(STORAGE_KEYS.COVER_URL_CACHE, JSON.stringify(merged));
      } catch {}
      return merged;
    });
  }, []);

  // Melodies Left Sidebar Frosted Wallpaper Visibility & Adjustable Opacity!
  const [sidebarGlass, setSidebarGlass] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.SIDEBAR_GLASS));
      if (saved && typeof saved === 'object') {
        return {
          showWallpaper: saved.showWallpaper !== false,
          opacity: typeof saved.opacity === 'number' ? saved.opacity : 74
        };
      }
    } catch {}
    return { showWallpaper: true, opacity: 74 }; // true = heavily blurred wallpaper visible behind sidebar; false = solid opaque default
  });

  const [themeColorsMap, setThemeColorsMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.THEME_COLORS)) || {};
    } catch {
      return {};
    }
  });

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
  }, []);

  const updateCurrentThemeColors = useCallback(
    (patch) => {
      setThemeColorsMap((prev) => ({
        ...prev,
        [theme]: {
          ...(prev[theme] || { presetId: 'default', useGradient: false }),
          ...patch
        }
      }));
    },
    [theme]
  );

  const resetCurrentThemeColors = useCallback(() => {
    setThemeColorsMap((prev) => {
      const next = { ...prev };
      delete next[theme];
      return next;
    });
  }, [theme]);

  const allWallpapers = [...WALLPAPERS, ...customWallpapers];
  const resolveWallpaperObj = useCallback(
    (wallId) => allWallpapers.find((w) => w.id === wallId) || WALLPAPERS[0],
    [allWallpapers]
  );

  // Add custom dragged/uploaded image compressed cleanly via canvas to WebP dataURL
  const addCustomWallpaperFromFile = useCallback(
    async (file) => {
      if (!file || !file.type.startsWith('image/')) {
        throw new Error('Selecciona un archivo de imagen válido (JPG, PNG, WebP).');
      }
      const dataUrl = await new Promise((resolve, reject) => {
        const img = new Image();
        const objUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          const maxW = 1920;
          const maxH = 1080;
          let w = img.width;
          let h = img.height;
          const ratio = Math.min(maxW / w, maxH / h, 1);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/webp', 0.84));
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          reject(new Error('No se pudo leer la imagen subida.'));
        };
        img.src = objUrl;
      });

      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 28) || 'Fondo Propio';
      const newEntry = {
        id: `custom-wall-${Date.now()}`,
        name: `★ ${cleanName}`,
        subtitle: 'Imagen propia subida para tus temas',
        url: dataUrl,
        isCustom: true
      };

      setCustomWallpapers((prev) => {
        const updated = [newEntry, ...prev];
        idbSet(STORAGE_KEYS.CUSTOM_WALLPAPERS, updated);
        return updated;
      });

      // Automatically apply to the currently active theme!
      setThemeWallpapersMap((prev) => ({
        ...prev,
        [theme]: newEntry.id
      }));

      return newEntry;
    },
    [theme]
  );

  const removeCustomWallpaper = useCallback((wallId) => {
    setCustomWallpapers((prev) => {
      const updated = prev.filter((w) => w.id !== wallId);
      idbSet(STORAGE_KEYS.CUSTOM_WALLPAPERS, updated);
      return updated;
    });
    setThemeWallpapersMap((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (next[k] === wallId) next[k] = 'default';
      }
      return next;
    });
  }, []);

  const [config, setConfig] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG));
      return saved ? { ...DEFAULT_CONFIG, ...saved } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [jdOnline, setJdOnline] = useState(false);

  const [workerKeyInfo, setWorkerKeyInfo] = useState({
    cfKeysCount: 0,
    cfKeyLabels: [],
    kvBound: false
  });

  const [quotaStats, setQuotaStats] = useState(() => {
    const today = todayKey();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.QUOTA));
      if (saved && saved.date === today) {
        return {
          date: today,
          apiCallsToday: saved.apiCallsToday || 0,
          cacheHits: saved.cacheHits || 0,
          activeEngine: saved.activeEngine || 'Cascada Inteligente',
          activeKeyLabel: saved.activeKeyLabel || 'En espera'
        };
      }
    } catch {}
    return {
      date: today,
      apiCallsToday: 0,
      cacheHits: 0,
      activeEngine: 'Cascada Inteligente',
      activeKeyLabel: 'En espera'
    };
  });

  // Workspace states (Restored seamlessly on F5 / Page Refresh from single overwriteable slot!)
  const [currentCollection, setCurrentCollection] = useState(
    () => initialSavedView?.currentCollection || null
  );
  const [artistView, setArtistView] = useState(() => initialSavedView?.artistView || null);
  const [discFilter, setDiscFilter] = useState(() => initialSavedView?.discFilter || 'playlist');
  const [loadingCollection, setLoadingCollection] = useState(false);
  const [workspaceResetTick, setWorkspaceResetTick] = useState(0);

  // Browser History Stack + Single-Slot Refresh Persistence (Zero bloat: overwrites 1 key!)
  const isPoppingHistoryRef = useRef(false);
  const navSnapshotRef = useRef(null);

  useEffect(() => {
    const snap = {
      sonarCheckpoint: true,
      activeTab,
      currentCollection,
      artistView,
      discFilter
    };
    navSnapshotRef.current = snap;
    try {
      localStorage.setItem(STORAGE_KEYS.LAST_VIEW, JSON.stringify(snap));
      // Keep current history entry up-to-date so F5 always reloads the latest hydrated tracks/URLs too!
      window.history.replaceState(snap, '');
    } catch {}
  }, [activeTab, currentCollection, artistView, discFilter]);

  const pushNavCheckpoint = useCallback((nextSnapshot) => {
    if (isPoppingHistoryRef.current) return;
    try {
      const snap = {
        sonarCheckpoint: true,
        activeTab: nextSnapshot.activeTab ?? navSnapshotRef.current?.activeTab ?? 'workspace',
        currentCollection:
          nextSnapshot.currentCollection !== undefined
            ? nextSnapshot.currentCollection
            : navSnapshotRef.current?.currentCollection ?? null,
        artistView:
          nextSnapshot.artistView !== undefined
            ? nextSnapshot.artistView
            : navSnapshotRef.current?.artistView ?? null,
        discFilter:
          nextSnapshot.discFilter ?? navSnapshotRef.current?.discFilter ?? 'playlist'
      };
      window.history.pushState(snap, '');
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (!window.history.state?.sonarCheckpoint) {
        window.history.replaceState(
          {
            sonarCheckpoint: true,
            activeTab: initialSavedView?.activeTab || 'workspace',
            currentCollection: initialSavedView?.currentCollection || null,
            artistView: initialSavedView?.artistView || null,
            discFilter: initialSavedView?.discFilter || 'playlist'
          },
          ''
        );
      }
    } catch {}

    const onPopState = (e) => {
      const st = e.state;
      if (!st || !st.sonarCheckpoint) return;
      isPoppingHistoryRef.current = true;
      setActiveTab(st.activeTab || 'workspace');
      setArtistView(st.artistView || null);
      setDiscFilter(st.discFilter || 'playlist');
      setCurrentCollection(st.currentCollection || null);
      if (!st.currentCollection && !st.artistView) {
        setWorkspaceResetTick((t) => t + 1);
      }
      setTimeout(() => {
        isPoppingHistoryRef.current = false;
      }, 60);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const resetWorkspace = useCallback(() => {
    setCurrentCollection(null);
    setArtistView(null);
    setDiscFilter('playlist');
    setWorkspaceResetTick((t) => t + 1);
  }, []);

  const navigateSection = useCallback(
    (nextTab, preserveWorkspace = false) => {
      const nextCol = preserveWorkspace ? navSnapshotRef.current?.currentCollection : null;
      const nextArt = preserveWorkspace ? navSnapshotRef.current?.artistView : null;
      const nextFilter = preserveWorkspace ? navSnapshotRef.current?.discFilter : 'playlist';

      pushNavCheckpoint({
        activeTab: nextTab,
        currentCollection: nextCol,
        artistView: nextArt,
        discFilter: nextFilter
      });

      if (!preserveWorkspace) {
        resetWorkspace();
      }
      setActiveTab(nextTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushNavCheckpoint, resetWorkspace]
  );

  const [confirmState, setConfirmState] = useState(null);
  const askConfirm = useCallback(
    ({ title, message, confirmLabel = 'Confirmar', danger = true, onConfirm }) => {
      setConfirmState({ title, message, confirmLabel, danger, onConfirm });
    },
    []
  );
  const closeConfirm = useCallback(() => setConfirmState(null), []);

  // Multi-Crate State
  const [crateState, setCrateState] = useState(() => {
    try {
      const v2 = JSON.parse(localStorage.getItem(STORAGE_KEYS.CRATE));
      if (v2 && Array.isArray(v2.crates) && v2.crates.length > 0) {
        return {
          crates: v2.crates,
          defaultCrateId: v2.defaultCrateId || v2.crates[0].id,
          activeViewCrateId: v2.activeViewCrateId || v2.defaultCrateId || v2.crates[0].id
        };
      }
    } catch {}
    return {
      crates: [{ id: 'default', name: 'Bandeja Principal', packages: [] }],
      defaultCrateId: 'default',
      activeViewCrateId: 'default'
    };
  });

  const [pendingCratePackage, setPendingCratePackage] = useState(null);

  // Normalize Mis Listas to ALWAYS ensure the permanent, non-deletable "Favoritas" list (`mylist-favs`) exists at the top!
  const normalizeMyLists = (raw) => {
    const baseLists = Array.isArray(raw?.lists) ? [...raw.lists] : [];
    const favIdx = baseLists.findIndex((l) => l.id === 'mylist-favs');
    let favList;
    if (favIdx >= 0) {
      favList = {
        ...baseLists[favIdx],
        id: 'mylist-favs',
        name: 'Favoritas',
        isProtected: true,
        tracks: Array.isArray(baseLists[favIdx].tracks) ? baseLists[favIdx].tracks : []
      };
      baseLists.splice(favIdx, 1);
    } else {
      favList = { id: 'mylist-favs', name: 'Favoritas', isProtected: true, tracks: [] };
    }
    const lists = [favList, ...baseLists];
    return {
      lists,
      defaultListId: raw?.defaultListId || 'mylist-favs',
      activeListId: raw?.activeListId || raw?.defaultListId || 'mylist-favs'
    };
  };

  const [myListsState, setMyListsState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAYLISTS));
      if (saved) return normalizeMyLists(saved);
    } catch {}
    return normalizeMyLists(null);
  });

  const [pendingListPayload, setPendingListPayload] = useState(null);

  // Persistent Resolved YouTube URL Dictionary (so playing a song NEVER asks for its YouTube URL a second time!)
  const [resolvedUrlCache, setResolvedUrlCache] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.RESOLVED_URLS)) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RESOLVED_URLS, JSON.stringify(resolvedUrlCache));
      idbSet(STORAGE_KEYS.RESOLVED_URLS, resolvedUrlCache);
    } catch {}
  }, [resolvedUrlCache]);

  const makeTrackNormKey = useCallback((artist = '', title = '') => {
    return `${String(artist || '').trim().toLowerCase()}::${String(title || '').trim().toLowerCase()}`;
  }, []);

  const lookupResolvedYtMatch = useCallback(
    (artist, title) => {
      if (!title) return null;
      const k = makeTrackNormKey(artist, title);
      return resolvedUrlCache[k] || null;
    },
    [resolvedUrlCache, makeTrackNormKey]
  );

  // Persistent Playback Session ("Reproducción" section) — survives tab navigation, refresh, and STOP so user can inspect played/current/upcoming tracks and resume anytime!
  const [playbackSession, setPlaybackSession] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAYBACK_SESSION));
      if (saved && Array.isArray(saved.queue) && saved.queue.length > 0) {
        return saved;
      }
    } catch {}
    return {
      sourceTitle: '',
      sourceSubtitle: '',
      sourceCover: '',
      queue: [],
      lastIndex: 0,
      playedIndices: [],
      isStopped: true,
      updatedAt: null
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYBACK_SESSION, JSON.stringify(playbackSession));
      idbSet(STORAGE_KEYS.PLAYBACK_SESSION, playbackSession);
    } catch {}
  }, [playbackSession]);

  // Active Bottom Playback Control Deck (hidden when stopped, while `playbackSession` stays alive in Reproducción section!)
  const [playerQueue, setPlayerQueue] = useState([]);
  const [playerIndex, setPlayerIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [loopQueue, setLoopQueue] = useState(false);

  // Zero-API, Ultra-Lightweight Local Musical Telemetry (~4-10 KB max, 0 tokens, 0 API quota!)
  const [userStats, setUserStats] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_STATS));
      if (saved && typeof saved === 'object') {
        return {
          totalPlays: Number(saved.totalPlays) || 0,
          totalMinutesListened: Number(saved.totalMinutesListened) || 0,
          carAudioFixedCount: Number(saved.carAudioFixedCount) || 0,
          hourlyActivity:
            Array.isArray(saved.hourlyActivity) && saved.hourlyActivity.length === 24
              ? saved.hourlyActivity
              : new Array(24).fill(0),
          dailyActivity: saved.dailyActivity || {},
          trackPlayMap: saved.trackPlayMap || {}
        };
      }
    } catch {}
    return {
      totalPlays: 0,
      totalMinutesListened: 0,
      carAudioFixedCount: 0,
      hourlyActivity: new Array(24).fill(0),
      dailyActivity: {},
      trackPlayMap: {}
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.USER_STATS, JSON.stringify(userStats));
      idbSet(STORAGE_KEYS.USER_STATS, userStats);
    } catch {}
  }, [userStats]);

  const bumpDailyStat = useCallback((field, amount = 1) => {
    const day = todayKey();
    const hr = new Date().getHours();
    setUserStats((prev) => {
      const nextDaily = { ...prev.dailyActivity };
      const curDay = nextDaily[day] || { searches: 0, plays: 0, jdSent: 0, carFixed: 0 };
      nextDaily[day] = {
        ...curDay,
        [field]: (Number(curDay[field]) || 0) + amount
      };
      // Trim dailyActivity to last 21 days so it stays <1 KB forever
      const sortedDays = Object.keys(nextDaily).sort();
      if (sortedDays.length > 21) {
        for (const oldD of sortedDays.slice(0, sortedDays.length - 21)) {
          delete nextDaily[oldD];
        }
      }
      const nextHourly = [...prev.hourlyActivity];
      nextHourly[hr] = (nextHourly[hr] || 0) + 1;

      return {
        ...prev,
        hourlyActivity: nextHourly,
        dailyActivity: nextDaily,
        ...(field === 'carFixed'
          ? { carAudioFixedCount: (prev.carAudioFixedCount || 0) + amount }
          : {})
      };
    });
  }, []);

  const logLocalPlay = useCallback((track) => {
    if (!track?.title) return;
    const day = todayKey();
    const hr = new Date().getHours();
    const key = `${(track.artist || '').toLowerCase().trim()}::${track.title.toLowerCase().trim()}`;

    setUserStats((prev) => {
      const nextHourly = [...prev.hourlyActivity];
      nextHourly[hr] = (nextHourly[hr] || 0) + 1;

      const nextDaily = { ...prev.dailyActivity };
      const curDay = nextDaily[day] || { searches: 0, plays: 0, jdSent: 0, carFixed: 0 };
      nextDaily[day] = { ...curDay, plays: (curDay.plays || 0) + 1 };

      const nextMap = { ...prev.trackPlayMap };
      const existing = nextMap[key] || {
        title: track.title,
        artist: track.artist || 'Artista',
        cover: track.cover || '',
        plays: 0
      };
      nextMap[key] = {
        ...existing,
        cover: track.cover || existing.cover || '',
        plays: (existing.plays || 0) + 1,
        lastPlayed: Date.now()
      };

      // Auto-prune trackPlayMap to top 100 tracks so storage stays tiny (<8 KB)
      const entries = Object.entries(nextMap);
      if (entries.length > 100) {
        entries.sort((a, b) => (b[1].plays || 0) - (a[1].plays || 0));
        const pruned = {};
        for (const [k, v] of entries.slice(0, 100)) pruned[k] = v;
        return {
          ...prev,
          totalPlays: (prev.totalPlays || 0) + 1,
          hourlyActivity: nextHourly,
          dailyActivity: nextDaily,
          trackPlayMap: pruned
        };
      }

      return {
        ...prev,
        totalPlays: (prev.totalPlays || 0) + 1,
        hourlyActivity: nextHourly,
        dailyActivity: nextDaily,
        trackPlayMap: nextMap
      };
    });
  }, []);

  const addListeningMinutes = useCallback((mins = 0.25) => {
    setUserStats((prev) => ({
      ...prev,
      totalMinutesListened: Math.round(((prev.totalMinutesListened || 0) + mins) * 100) / 100
    }));
  }, []);

  const logCarAudioFix = useCallback(
    (count = 1) => {
      bumpDailyStat('carFixed', count);
    },
    [bumpDailyStat]
  );

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY)) || [];
    } catch {
      return [];
    }
  });

  // Sync & Storage Telemetry (10-minute interval only when changes exist)
  const [syncStatus, setSyncStatus] = useState('synced'); // 'synced' | 'dirty' | 'syncing' | 'error'
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [storageInfo, setStorageInfo] = useState({
    persisted: false,
    usageBytes: 0,
    quotaBytes: 0,
    localBytes: 0,
    idbBytes: 0
  });

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3400 ? null : prev));
    }, 3500);
  }, []);

  const refreshStorageTelemetry = useCallback(async () => {
    const [persisted, est] = await Promise.all([
      checkPersistenceStatus(),
      estimateStorageUsage()
    ]);
    setStorageInfo({ persisted, ...est });
  }, []);

  // Hydrate custom wallpapers & IndexedDB fallback on startup
  useEffect(() => {
    (async () => {
      try {
        const savedCustomWalls = await idbGet(STORAGE_KEYS.CUSTOM_WALLPAPERS);
        if (Array.isArray(savedCustomWalls) && savedCustomWalls.length) {
          setCustomWallpapers(savedCustomWalls);
        }
        if (!localStorage.getItem(STORAGE_KEYS.CONFIG)) {
          const idbCfg = await idbGet(STORAGE_KEYS.CONFIG);
          if (idbCfg) setConfig((prev) => ({ ...prev, ...idbCfg }));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CRATE)) {
          const idbCr = await idbGet(STORAGE_KEYS.CRATE);
          if (idbCr?.crates?.length) setCrateState(idbCr);
        }
        if (!localStorage.getItem(STORAGE_KEYS.PLAYLISTS)) {
          const idbPl = await idbGet(STORAGE_KEYS.PLAYLISTS);
          if (idbPl?.lists?.length) setMyListsState(normalizeMyLists(idbPl));
        }
        if (!localStorage.getItem(STORAGE_KEYS.USER_STATS)) { const idbSt = await idbGet(STORAGE_KEYS.USER_STATS); if (idbSt) setUserStats((p) => ({ ...p, ...idbSt })); }
        if (!localStorage.getItem(STORAGE_KEYS.TRACK_META_CACHE)) { const idbTm = await idbGet(STORAGE_KEYS.TRACK_META_CACHE); if (idbTm) setTrackMetaCache(idbTm); }
        if (!localStorage.getItem(STORAGE_KEYS.RESOLVED_URLS)) { const idbRu = await idbGet(STORAGE_KEYS.RESOLVED_URLS); if (idbRu) setResolvedUrlCache(idbRu); }
        if (!localStorage.getItem(STORAGE_KEYS.PLAYBACK_SESSION)) { const idbPs = await idbGet(STORAGE_KEYS.PLAYBACK_SESSION); if (idbPs?.queue?.length) setPlaybackSession(idbPs); }
        if (!localStorage.getItem(STORAGE_KEYS.HISTORY)) {
          const idbHi = await idbGet(STORAGE_KEYS.HISTORY);
          if (Array.isArray(idbHi) && idbHi.length) setHistory(idbHi);
        }
      } catch {}
      refreshStorageTelemetry();
    })();
  }, [refreshStorageTelemetry]);

  // Apply Theme, Mode, Dynamic Colors & Favicon
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-mode', mode);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
    localStorage.setItem(STORAGE_KEYS.THEME_MODES, JSON.stringify(themeModesMap));
    localStorage.setItem(STORAGE_KEYS.THEME_COLORS, JSON.stringify(themeColorsMap));
    idbSet(STORAGE_KEYS.THEME, theme);
    idbSet(STORAGE_KEYS.THEME_MODES, themeModesMap);
    idbSet(STORAGE_KEYS.THEME_COLORS, themeColorsMap);

    const meta = getThemeMeta(theme);
    const customEntry = themeColorsMap[theme];

    root.style.removeProperty('--accent-primary');
    root.style.removeProperty('--accent-secondary');
    root.style.removeProperty('--accent-on-primary');
    root.style.removeProperty('--accent-gradient');

    let finalPrimary = meta.defaultPrimary || '#FF1E8A';
    let finalSecondary = meta.defaultSecondary || '#00E5FF';

    if (customEntry) {
      if (customEntry.presetId && customEntry.presetId !== 'default' && customEntry.presetId !== 'custom') {
        const preset = COLOR_PRESETS.find((p) => p.id === customEntry.presetId);
        if (preset && preset.primary) {
          finalPrimary = preset.primary;
          finalSecondary = preset.secondary || preset.primary;
          root.style.setProperty('--accent-primary', finalPrimary);
          root.style.setProperty('--accent-secondary', finalSecondary);
          if (preset.onPrimary) root.style.setProperty('--accent-on-primary', preset.onPrimary);
          if (preset.isGradient) {
            root.style.setProperty(
              '--accent-gradient',
              `linear-gradient(135deg, ${finalPrimary} 0%, ${finalSecondary} 100%)`
            );
          }
        }
      } else if (customEntry.presetId === 'custom' && customEntry.customPrimary) {
        finalPrimary = customEntry.customPrimary;
        finalSecondary = customEntry.customSecondary || customEntry.customPrimary;
        root.style.setProperty('--accent-primary', finalPrimary);
        root.style.setProperty('--accent-secondary', finalSecondary);
        root.style.setProperty('--accent-on-primary', '#FFFFFF');
        if (customEntry.useGradient) {
          root.style.setProperty(
            '--accent-gradient',
            `linear-gradient(135deg, ${finalPrimary} 0%, ${finalSecondary} 100%)`
          );
        }
      }
    }

    const computedStyle = getComputedStyle(root);
    const bgHex = computedStyle.getPropertyValue('--bg-primary').trim() || '#090D16';
    const resolvedP = computedStyle.getPropertyValue('--accent-primary').trim() || finalPrimary;
    const resolvedS = computedStyle.getPropertyValue('--accent-secondary').trim() || finalSecondary;
    updateDynamicFavicon(resolvedP, resolvedS, bgHex);
  }, [theme, mode, themeModesMap, themeColorsMap]);

  // Apply Per-Theme Wallpaper & Sidebar Glass
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.THEME_WALLPAPERS, JSON.stringify(themeWallpapersMap));
    localStorage.setItem(STORAGE_KEYS.THEME_DIMS, JSON.stringify(themeDimsMap));
    idbSet(STORAGE_KEYS.THEME_DIMS, themeDimsMap);
    localStorage.setItem(STORAGE_KEYS.SIDEBAR_GLASS, JSON.stringify(sidebarGlass));
    idbSet(STORAGE_KEYS.THEME_WALLPAPERS, themeWallpapersMap);
    idbSet(STORAGE_KEYS.SIDEBAR_GLASS, sidebarGlass);

    const activeWall = resolveWallpaperObj(wallpaper);
    if (activeWall && activeWall.url) {
      document.body.classList.add('has-custom-wallpaper');
    } else {
      document.body.classList.remove('has-custom-wallpaper');
    }
  }, [themeWallpapersMap, themeDimsMap, wallpaper, wallpaperDim, sidebarGlass, resolveWallpaperObj]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
    idbSet(STORAGE_KEYS.CONFIG, config);
  }, [config]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CRATE, JSON.stringify(crateState));
    idbSet(STORAGE_KEYS.CRATE, crateState);
  }, [crateState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(myListsState));
    idbSet(STORAGE_KEYS.PLAYLISTS, myListsState);
  }, [myListsState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
    idbSet(STORAGE_KEYS.HISTORY, history);
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.QUOTA, JSON.stringify(quotaStats));
    idbSet(STORAGE_KEYS.QUOTA, quotaStats);
  }, [quotaStats]);

  // Scroll velocity tilt
  useEffect(() => {
    let lastY = window.scrollY;
    let rafId = null;
    let resetTimer = null;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const dy = window.scrollY - lastY;
        lastY = window.scrollY;
        const tilt = Math.max(-0.5, Math.min(0.5, dy * 0.012));
        document.documentElement.style.setProperty('--scroll-tilt', `${tilt.toFixed(2)}deg`);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          document.documentElement.style.setProperty('--scroll-tilt', '0deg');
        }, 140);
        rafId = null;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(resetTimer);
    };
  }, []);

  const refreshJDStatus = useCallback(async () => {
    const alive = await checkJDownloaderLocal();
    setJdOnline(alive);
    return alive;
  }, []);

  useEffect(() => {
    refreshJDStatus();
    const interval = setInterval(refreshJDStatus, 12000);
    return () => clearInterval(interval);
  }, [refreshJDStatus]);

  const verifyUnlock = useCallback(async (workerUrl, accessKey) => {
    const cleanUrl = (workerUrl || '').trim().replace(/\/+$/, '');
    if (!cleanUrl || !accessKey) {
      return { ok: false, error: 'Introduce la URL de tu Worker y tu Clave Maestra.' };
    }
    try {
      const res = await fetch(`${cleanUrl}/api/ping`, {
        method: 'GET',
        headers: { 'X-Sonar-Key': accessKey.trim() }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Clave Maestra incorrecta o Worker no autorizado.' };
      }
      setConfig((prev) => ({ ...prev, workerUrl: cleanUrl, accessKey: accessKey.trim() }));
      setWorkerKeyInfo({
        cfKeysCount: Number(data.cfKeysCount) || (data.ytApiConfigured ? 1 : 0),
        cfKeyLabels: Array.isArray(data.cfKeyLabels) ? data.cfKeyLabels : [],
        kvBound: Boolean(data.kvBound)
      });
      setIsUnlocked(true);
      setLastSyncedAt(new Date());
      setSyncStatus('synced');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: `No se pudo conectar con el Worker (${err.message}). Revisa la URL.` };
    }
  }, []);

  useEffect(() => {
    (async () => {
      if (config.workerUrl && config.accessKey) {
        const res = await verifyUnlock(config.workerUrl, config.accessKey);
        if (!res.ok) setIsUnlocked(false);
      }
      setAuthChecking(false);
    })();
  }, []); // eslint-disable-line

  // =========================================================================
  // AUTO-SYNC & 1-CLICK MANUAL SYNC (IndexedDB + Worker Ping + Cloud KV Backup)
  // =========================================================================
  const syncNow = useCallback(
    async ({ silent = false } = {}) => {
      if (!config.workerUrl || !config.accessKey) return false;
      setSyncStatus('syncing');
      try {
        const cleanUrl = config.workerUrl.replace(/\/+$/, '');
        // 1. Sync Worker keys & health
        const pingRes = await fetch(`${cleanUrl}/api/ping`, {
          method: 'GET',
          headers: { 'X-Sonar-Key': config.accessKey }
        });
        const pingData = await pingRes.json().catch(() => ({}));
        if (pingRes.ok && pingData.ok) {
          setWorkerKeyInfo({
            cfKeysCount: Number(pingData.cfKeysCount) || (pingData.ytApiConfigured ? 1 : 0),
            cfKeyLabels: Array.isArray(pingData.cfKeyLabels) ? pingData.cfKeyLabels : [],
            kvBound: Boolean(pingData.kvBound)
          });
        }

        // 2. Mirror lightweight state to IndexedDB + Cloudflare KV (excluding heavy dataURL blobs from network)
        const lightThemeWalls = {};
        for (const [k, v] of Object.entries(themeWallpapersMap)) {
          if (!String(v).startsWith('custom-wall-')) lightThemeWalls[k] = v;
        }

        const backupPayload = {
          app: 'SonarSync',
          version: '2.7',
          theme,
          themeModesMap,
          themeWallpapersMap: lightThemeWalls,
          themeDimsMap,
          sidebarGlass,
          themeColorsMap,
          crateState,
          myListsState,
          history: history.slice(0, 80),
          userStats
        };

        await Promise.all([
          idbSet('sonarsync_full_snapshot_v19', backupPayload),
          refreshJDStatus(),
          fetch(`${cleanUrl}/api/backup`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Sonar-Key': config.accessKey
            },
            body: JSON.stringify(backupPayload)
          }).catch(() => null)
        ]);

        hasUnsyncedRef.current = false;
        setHasUnsyncedChanges(false);
        setLastSyncedAt(new Date());
        setSyncStatus('synced');
        if (!silent) {
          showToast(
            pingData.kvBound
              ? 'Sincronizado en IndexedDB y en tu nube Cloudflare KV'
              : 'Sincronizado localmente y con tu Cloudflare Worker',
            'success'
          );
        }
        return true;
      } catch (err) {
        setSyncStatus('error');
        if (!silent) showToast(`Error al sincronizar: ${err.message}`, 'error');
        return false;
      }
    },
    [
      config.workerUrl,
      config.accessKey,
      theme,
      mode,
      themeWallpapersMap,
      wallpaperDim,
      sidebarGlass,
      themeColorsMap,
      crateState,
      myListsState,
      trackMetaCache,
      resolvedUrlCache,
      playbackSession,
      history,
      refreshJDStatus,
      showToast
    ]
  );

  // Mark state as having pending cloud sync changes (localStorage & IndexedDB already save instantaneously!)
  const initialMountSyncSkip = useRef(true);
  const hasUnsyncedRef = useRef(false);
  const syncNowRef = useRef(syncNow);
  useEffect(() => {
    syncNowRef.current = syncNow;
  }, [syncNow]);

  useEffect(() => {
    if (!isUnlocked) return;
    if (initialMountSyncSkip.current) {
      initialMountSyncSkip.current = false;
      return;
    }
    hasUnsyncedRef.current = true;
    setHasUnsyncedChanges(true);
    setSyncStatus((prev) => (prev === 'syncing' ? prev : 'dirty'));
  }, [
    isUnlocked,
    crateState,
    myListsState,
    theme,
    themeModesMap,
    themeWallpapersMap,
    themeDimsMap,
    themeColorsMap,
    sidebarGlass
  ]);

  // Background Cloud Sync ONLY ONCE EVERY 10 MINUTES (600,000 ms) AND ONLY IF CHANGES OCCURRED!
  useEffect(() => {
    if (!isUnlocked) return;
    const TEN_MINUTES_MS = 10 * 60 * 1000;
    const interval = setInterval(() => {
      if (hasUnsyncedRef.current) {
        syncNowRef.current({ silent: true });
      }
    }, TEN_MINUTES_MS);
    return () => clearInterval(interval);
  }, [isUnlocked]);

  // Auto-sync when browser regains focus or network reconnects
  useEffect(() => {
    if (!isUnlocked) return;
    const onOnline = () => syncNow({ silent: true });
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshJDStatus();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isUnlocked, syncNow, refreshJDStatus]);

  const workerFetch = useCallback(
    async (endpoint, options = {}) => {
      const cleanUrl = config.workerUrl.replace(/\/+$/, '');
      const headers = {
        'Content-Type': 'application/json',
        'X-Sonar-Key': config.accessKey,
        ...(config.extraYoutubeKeys?.length
          ? { 'X-Extra-YT-Keys': config.extraYoutubeKeys.join(',') }
          : {}),
        ...(config.pipedInstances?.length
          ? { 'X-Piped-Instances': config.pipedInstances.join(',') }
          : {}),
        ...(options.headers || {})
      };

      const res = await fetch(`${cleanUrl}${endpoint}`, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Error ${res.status} en el Worker`);
      }

      if (data.totalPoolKeys !== undefined && data.cfKeysCount !== undefined) {
        setWorkerKeyInfo((prev) => ({ ...prev, cfKeysCount: data.cfKeysCount }));
      }

      if (data.engineUsed || data.cacheHit !== undefined || data.keyUsed) {
        const today = todayKey();
        setQuotaStats((prev) => {
          const baseCalls = prev.date === today ? prev.apiCallsToday : 0;
          const baseHits = prev.date === today ? prev.cacheHits : 0;
          return {
            date: today,
            apiCallsToday: baseCalls + (data.apiPointUsed ? 1 : 0),
            cacheHits: baseHits + (data.cacheHit ? 1 : 0),
            activeEngine: data.engineUsed || prev.activeEngine,
            activeKeyLabel: data.keyUsed || prev.activeKeyLabel
          };
        });
      }
      return data;
    },
    [config]
  );

  const propagateResolvedUrl = useCallback(
    (artist, title, ytMatch, alternatives = []) => {
      if (!ytMatch?.url || !title) return;
      const normA = (artist || '').trim().toLowerCase();
      const normT = title.trim().toLowerCase();
      const normKey = `${normA}::${normT}`;

      const matchRecord = {
        url: ytMatch.url,
        videoId: ytMatch.videoId,
        title: ytMatch.title || title,
        channel: ytMatch.channel || 'YouTube',
        durationSec: ytMatch.durationSec || 0,
        durationText: ytMatch.durationText || '',
        precision: ytMatch.precision || 'match',
        alternatives: Array.isArray(alternatives) ? alternatives : []
      };

      // 1. Save in permanent Resolved URL Cache (capped at 1500 entries so it stays lightweight)
      setResolvedUrlCache((prev) => {
        const next = { ...prev, [normKey]: matchRecord };
        const keys = Object.keys(next);
        if (keys.length > 1500) {
          for (const dk of keys.slice(0, keys.length - 1500)) delete next[dk];
        }
        return next;
      });

      const matchesSong = (trk) =>
        trk?.title?.trim().toLowerCase() === normT &&
        (!normA || !trk.artist || trk.artist.trim().toLowerCase() === normA);

      // 2. Immediately update `currentCollection` in Descubrir so the YouTube URL & badge appear right on the song row!
      setCurrentCollection((prev) => {
        if (!prev?.tracks?.length) return prev;
        let hit = false;
        const nextTracks = prev.tracks.map((trk) => {
          if (matchesSong(trk) && (!trk.ytMatch?.url || trk.ytMatch.videoId !== matchRecord.videoId)) {
            hit = true;
            return {
              ...trk,
              ytMatch: matchRecord,
              alternatives: matchRecord.alternatives.length ? matchRecord.alternatives : trk.alternatives || [],
              matchStatus: 'matched'
            };
          }
          return trk;
        });
        return hit ? { ...prev, tracks: nextTracks } : prev;
      });

      // 3. Update `artistView.playlistCollection` if active
      setArtistView((prev) => {
        if (!prev?.playlistCollection?.tracks?.length) return prev;
        let hit = false;
        const nextTracks = prev.playlistCollection.tracks.map((trk) => {
          if (matchesSong(trk) && !trk.ytMatch?.url) {
            hit = true;
            return {
              ...trk,
              ytMatch: matchRecord,
              alternatives: matchRecord.alternatives,
              matchStatus: 'matched'
            };
          }
          return trk;
        });
        return hit
          ? { ...prev, playlistCollection: { ...prev.playlistCollection, tracks: nextTracks } }
          : prev;
      });

      // 4. Update `myListsState` (Favoritas & all personal lists)
      setMyListsState((prev) => {
        let changed = false;
        const nextLists = prev.lists.map((lst) => {
          let listChanged = false;
          const nextTracks = lst.tracks.map((trk) => {
            if (!trk.url && matchesSong(trk)) {
              changed = true;
              listChanged = true;
              return {
                ...trk,
                url: matchRecord.url,
                videoId: matchRecord.videoId,
                ytTitle: matchRecord.title
              };
            }
            return trk;
          });
          return listChanged ? { ...lst, tracks: nextTracks } : lst;
        });
        return changed ? { ...prev, lists: nextLists } : prev;
      });

      // 5. Update active `playerQueue` & persistent `playbackSession`
      setPlayerQueue((prev) =>
        prev.map((trk) =>
          matchesSong(trk) && !trk.url
            ? { ...trk, url: matchRecord.url, videoId: matchRecord.videoId, ytTitle: matchRecord.title }
            : trk
        )
      );

      setPlaybackSession((prev) => {
        if (!prev?.queue?.length) return prev;
        let hit = false;
        const nextQ = prev.queue.map((trk) => {
          if (matchesSong(trk) && !trk.url) {
            hit = true;
            return {
              ...trk,
              url: matchRecord.url,
              videoId: matchRecord.videoId,
              ytTitle: matchRecord.title
            };
          }
          return trk;
        });
        return hit ? { ...prev, queue: nextQ } : prev;
      });
    },
    []
  );

  // Propagate Year & Genre metadata across ultra-compact `trackMetaCache` ({ y, g, c, d }), Descubrir, Mis Listas & Reproducción!
  const propagateTrackMetadata = useCallback((metaByTrackKey = {}) => {
    const entries = Object.entries(metaByTrackKey);
    if (!entries.length) return;

    // 1. Persist in ultra-compact `trackMetaCache` (omits empty fields, capped at 2500 songs ~125 KB max!)
    setTrackMetaCache((prev) => {
      const next = { ...prev };
      for (const [k, info] of entries) {
        if (!info) continue;
        const old = next[k] || {};
        const y = info.year || old.y || old.year || '';
        const g = info.genre || old.g || old.genre || '';
        const c = info.cover || old.c || old.cover || '';
        const d = info.checked || old.d || (y && g) ? 1 : 0;
        const compact = {};
        if (y) compact.y = y;
        if (g) compact.g = g;
        if (c) compact.c = c;
        if (d) compact.d = 1;
        next[k] = compact;
      }
      const keys = Object.keys(next);
      if (keys.length > 2500) {
        for (const dk of keys.slice(0, keys.length - 2500)) delete next[dk];
      }
      return next;
    });

    // 2. Update active `currentCollection` in Descubrir (including marking `metaChecked: true` so checked songs never loop!)
    setCurrentCollection((prev) => {
      if (!prev?.tracks?.length) return prev;
      let hit = false;
      const nextTracks = prev.tracks.map((t) => {
        const k = `${(t.artist || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}`;
        const info = metaByTrackKey[k];
        if (!info) return t;
        const nextY = t.year || info.year || '';
        const nextG = t.genre || info.genre || '';
        const nextC = info.cover || t.cover || '';
        const nextChecked = Boolean(t.metaChecked || info.checked || (nextY && nextG));
        if (
          nextY !== (t.year || '') ||
          nextG !== (t.genre || '') ||
          nextC !== (t.cover || '') ||
          nextChecked !== Boolean(t.metaChecked) ||
          t.needsCoverHydration
        ) {
          hit = true;
          return {
            ...t,
            year: nextY,
            genre: nextG,
            cover: nextC,
            metaChecked: nextChecked,
            needsCoverHydration: !nextChecked
          };
        }
        return t;
      });
      return hit ? { ...prev, tracks: nextTracks } : prev;
    });

    // 3. Update active `playerQueue`
    setPlayerQueue((prev) =>
      prev.map((t) => {
        const k = `${(t.artist || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}`;
        const info = metaByTrackKey[k];
        if (!info) return t;
        return {
          ...t,
          year: t.year || info.year || '',
          genre: t.genre || info.genre || '',
          cover: t.cover || info.cover || ''
        };
      })
    );

    setMyListsState((prev) => {
      let changed = false;
      const nextLists = prev.lists.map((lst) => {
        let lChanged = false;
        const nextTracks = lst.tracks.map((t) => {
          const k = `${(t.artist || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}`;
          const info = metaByTrackKey[k];
          if (info && (!t.metaChecked || (!t.year && info.year) || (!t.genre && info.genre) || (!t.cover && info.cover))) {
            changed = true;
            lChanged = true;
            return {
              ...t,
              year: t.year || info.year || '',
              genre: t.genre || info.genre || '',
              cover: t.cover || info.cover || '',
              metaChecked: Boolean(t.metaChecked || info.checked)
            };
          }
          return t;
        });
        return lChanged ? { ...lst, tracks: nextTracks } : lst;
      });
      return changed ? { ...prev, lists: nextLists } : prev;
    });

    setPlaybackSession((prev) => {
      if (!prev?.queue?.length) return prev;
      let changed = false;
      const nextQ = prev.queue.map((t) => {
        const k = `${(t.artist || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}`;
        const info = metaByTrackKey[k];
        if (info && (!t.metaChecked || (!t.year && info.year) || (!t.genre && info.genre) || (!t.cover && info.cover))) {
          changed = true;
          return {
            ...t,
            year: t.year || info.year || '',
            genre: t.genre || info.genre || '',
            cover: t.cover || info.cover || '',
            metaChecked: Boolean(t.metaChecked || info.checked)
          };
        }
        return t;
      });
      return changed ? { ...prev, queue: nextQ } : prev;
    });
  }, []);

  const recordHistory = useCallback((entry) => {
    if (entry.status === 'searched') bumpDailyStat('searches', 1);
    setHistory((prev) => {
      const existingIdx = prev.findIndex((h) => h.id === entry.id);
      const updatedItem = {
        ...(existingIdx >= 0 ? prev[existingIdx] : {}),
        ...entry,
        timestamp: Date.now()
      };
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy.splice(existingIdx, 1);
        return [updatedItem, ...copy].slice(0, 150);
      }
      return [updatedItem, ...prev].slice(0, 150);
    });
  }, []);

  const updateHistoryStatus = useCallback((ids, newStatus) => {
    if (newStatus === 'sent') bumpDailyStat('jdSent', Array.isArray(ids) ? ids.length : 1);
    const idSet = new Set(Array.isArray(ids) ? ids : [ids]);
    setHistory((prev) =>
      prev.map((item) => (idSet.has(item.id) ? { ...item, status: newStatus, timestamp: Date.now() } : item))
    );
  }, []);

  // Multi-Crate CRUD
  const createCrate = useCallback((name, makeDefault = false) => {
    const cleanName = (name || '').trim() || `Bandeja ${Date.now().toString().slice(-3)}`;
    const id = `crate-${Date.now()}`;
    setCrateState((prev) => ({
      crates: [...prev.crates, { id, name: cleanName, packages: [] }],
      defaultCrateId: makeDefault ? id : prev.defaultCrateId,
      activeViewCrateId: id
    }));
    showToast(`Bandeja "${cleanName}" creada`, 'success');
    return id;
  }, [showToast]);

  const renameCrate = useCallback((id, newName) => {
    const clean = (newName || '').trim();
    if (!clean) return;
    setCrateState((prev) => ({
      ...prev,
      crates: prev.crates.map((c) => (c.id === id ? { ...c, name: clean } : c))
    }));
    showToast(`Bandeja renombrada a "${clean}"`, 'success');
  }, [showToast]);

  const renamePackageInCrate = useCallback((crateId, pkgId, newPkgName) => {
    const clean = (newPkgName || '').trim();
    if (!clean) return;
    setCrateState((prev) => ({
      ...prev,
      crates: prev.crates.map((c) =>
        c.id === crateId
          ? {
              ...c,
              packages: c.packages.map((p) => (p.id === pkgId ? { ...p, packageName: clean } : p))
            }
          : c
      )
    }));
    showToast('Nombre del álbum/playlist actualizado', 'success');
  }, [showToast]);

  const renameTrackInCrate = useCallback((crateId, pkgId, trackIdx, newArtist, newTitle) => {
    const cleanTitle = (newTitle || '').trim();
    if (!cleanTitle) return;
    setCrateState((prev) => ({
      ...prev,
      crates: prev.crates.map((c) =>
        c.id === crateId
          ? {
              ...c,
              packages: c.packages.map((p) =>
                p.id === pkgId
                  ? {
                      ...p,
                      tracks: p.tracks.map((t, idx) =>
                        idx === trackIdx
                          ? { ...t, artist: (newArtist ?? t.artist).trim(), title: cleanTitle }
                          : t
                      )
                    }
                  : p
              )
            }
          : c
      )
    }));
    showToast('Canción renombrada en la bandeja', 'success');
  }, [showToast]);

  const setDefaultCrate = useCallback((id) => {
    setCrateState((prev) => {
      const target = prev.crates.find((c) => c.id === id);
      if (target) showToast(`"${target.name}" es ahora tu bandeja predeterminada`, 'info');
      return { ...prev, defaultCrateId: id };
    });
  }, [showToast]);

  const setActiveViewCrateId = useCallback((id) => {
    setCrateState((prev) => ({ ...prev, activeViewCrateId: id }));
  }, []);

  const deleteCrate = useCallback((id) => {
    setCrateState((prev) => {
      if (prev.crates.length <= 1) {
        showToast('Debe existir al menos una bandeja activa.', 'error');
        return prev;
      }
      const remaining = prev.crates.filter((c) => c.id !== id);
      const nextDefault = prev.defaultCrateId === id ? remaining[0].id : prev.defaultCrateId;
      const nextActive = prev.activeViewCrateId === id ? nextDefault : prev.activeViewCrateId;
      return {
        crates: remaining,
        defaultCrateId: nextDefault,
        activeViewCrateId: nextActive
      };
    });
  }, [showToast]);

  const addPackageToCrate = useCallback(
    (pkg, targetCrateId = null) => {
      if (!pkg || !pkg.tracks?.length) return;
      const chosenId = targetCrateId || crateState.defaultCrateId;
      let targetCrateName = 'Bandeja';

      setCrateState((prev) => {
        const exists = prev.crates.some((c) => c.id === chosenId);
        const finalId = exists ? chosenId : prev.crates[0].id;
        return {
          ...prev,
          activeViewCrateId: finalId,
          crates: prev.crates.map((c) => {
            if (c.id !== finalId) return c;
            targetCrateName = c.name;
            const idx = c.packages.findIndex((p) => p.id === pkg.id);
            const nextPackages = [...c.packages];
            if (idx >= 0) nextPackages[idx] = pkg;
            else nextPackages.push(pkg);
            return { ...c, packages: nextPackages };
          })
        };
      });

      recordHistory({
        id: pkg.id,
        title: pkg.packageName,
        subtitle: `${pkg.tracks.length} pistas en "${targetCrateName}"`,
        cover: pkg.cover || '',
        trackCount: pkg.tracks.length,
        status: 'pending',
        payload: pkg
      });

      showToast(`Añadido a "${targetCrateName}" (${pkg.tracks.length} pistas)`, 'success');
    },
    [crateState.defaultCrateId, recordHistory, showToast]
  );

  const requestAddToCrate = useCallback((pkg) => {
    if (!pkg || !pkg.tracks?.length) {
      showToast('No hay pistas listas para añadir.', 'error');
      return;
    }
    setPendingCratePackage(pkg);
  }, [showToast]);

  const removePackageFromCrate = useCallback((pkgId, crateId = null) => {
    setCrateState((prev) => {
      const targetId = crateId || prev.activeViewCrateId || prev.defaultCrateId;
      return {
        ...prev,
        crates: prev.crates.map((c) =>
          c.id === targetId ? { ...c, packages: c.packages.filter((p) => p.id !== pkgId) } : c
        )
      };
    });
  }, []);

  const clearCrate = useCallback((crateId = null) => {
    setCrateState((prev) => {
      const targetId = crateId || prev.activeViewCrateId || prev.defaultCrateId;
      return {
        ...prev,
        crates: prev.crates.map((c) => (c.id === targetId ? { ...c, packages: [] } : c))
      };
    });
  }, []);

  // Mis Listas CRUD
  const createMyList = useCallback((name, makeDefault = false) => {
    const clean = (name || '').trim() || `Mi Lista ${Date.now().toString().slice(-3)}`;
    const id = `mylist-${Date.now()}`;
    setMyListsState((prev) => ({
      lists: [...prev.lists, { id, name: clean, tracks: [] }],
      defaultListId: makeDefault ? id : prev.defaultListId,
      activeListId: id
    }));
    showToast(`Lista "${clean}" creada en Mis Listas`, 'success');
    return id;
  }, [showToast]);

  const renameMyList = useCallback((id, newName) => {
    if (id === 'mylist-favs') {
      showToast('La lista fija "Favoritas" no se puede renombrar.', 'info');
      return;
    }
    const clean = (newName || '').trim();
    if (!clean) return;
    setMyListsState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) => (l.id === id ? { ...l, name: clean } : l))
    }));
    showToast(`Lista renombrada a "${clean}"`, 'success');
  }, [showToast]);

  const renameTrackInMyList = useCallback((listId, trackId, newArtist, newTitle) => {
    const cleanTitle = (newTitle || '').trim();
    if (!cleanTitle) return;
    setMyListsState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) =>
        l.id === listId
          ? {
              ...l,
              tracks: l.tracks.map((t) =>
                t.id === trackId
                  ? { ...t, artist: (newArtist ?? t.artist).trim(), title: cleanTitle }
                  : t
              )
            }
          : l
      )
    }));
    showToast('Canción actualizada en tu lista', 'success');
  }, [showToast]);

  const setDefaultMyList = useCallback((id) => {
    setMyListsState((prev) => {
      const target = prev.lists.find((l) => l.id === id);
      if (target) showToast(`"${target.name}" es ahora tu lista predeterminada`, 'info');
      return { ...prev, defaultListId: id };
    });
  }, [showToast]);

  const setActiveMyListId = useCallback((id) => {
    setMyListsState((prev) => ({ ...prev, activeListId: id }));
  }, []);

  const deleteMyList = useCallback((id) => {
    if (id === 'mylist-favs') {
      showToast('La lista "Favoritas" es permanente y no se puede eliminar.', 'error');
      return;
    }
    setMyListsState((prev) => {
      const rem = prev.lists.filter((l) => l.id !== id);
      const nextDef = prev.defaultListId === id ? 'mylist-favs' : prev.defaultListId;
      const nextAct = prev.activeListId === id ? nextDef : prev.activeListId;
      return { lists: rem, defaultListId: nextDef, activeListId: nextAct };
    });
  }, [showToast]);

  const addTracksToMyList = useCallback((tracksInput, targetListId = null) => {
    if (!tracksInput?.length) return;
    const chosenId = targetListId || myListsState.defaultListId;
    let listName = 'Mis Listas';

    setMyListsState((prev) => {
      const exists = prev.lists.some((l) => l.id === chosenId);
      const finalId = exists ? chosenId : prev.lists[0].id;
      return {
        ...prev,
        activeListId: finalId,
        lists: prev.lists.map((l) => {
          if (l.id !== finalId) return l;
          listName = l.name;
          const existingMap = new Map(
            l.tracks.map((t) => [`${(t.artist || '').toLowerCase()}::${(t.title || '').toLowerCase()}`, t])
          );
          const merged = [...l.tracks];

          for (const raw of tracksInput) {
            const key = `${(raw.artist || '').toLowerCase()}::${(raw.title || '').toLowerCase()}`;
            const incomingUrl = raw.url || raw.ytMatch?.url || '';
            const incomingVid = raw.videoId || raw.ytMatch?.videoId || '';
            const incomingYtTitle = raw.ytTitle || raw.ytMatch?.title || '';

            const cachedYt = resolvedUrlCache[key];
            const cachedMeta = trackMetaCache[key];
            const finalUrl = incomingUrl || cachedYt?.url || '';
            const finalVid = incomingVid || cachedYt?.videoId || '';
            const finalYtTitle = incomingYtTitle || cachedYt?.title || '';

            if (existingMap.has(key)) {
              const prevTrk = existingMap.get(key);
              const idx = merged.findIndex((m) => m.id === prevTrk.id);
              if (idx >= 0) {
                merged[idx] = {
                  ...prevTrk,
                  year: prevTrk.year || raw.year || cachedMeta?.y || cachedMeta?.year || '',
                  genre: prevTrk.genre || raw.genre || cachedMeta?.g || cachedMeta?.genre || '',
                  metaChecked: Boolean(prevTrk.metaChecked || raw.metaChecked || cachedMeta?.d),
                  cover: prevTrk.cover || raw.cover || '',
                  url: prevTrk.url || finalUrl,
                  videoId: prevTrk.videoId || finalVid,
                  ytTitle: prevTrk.ytTitle || finalYtTitle
                };
              }
            } else {
              const newEntry = {
                id: raw.id || `mlt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                title: raw.title || 'Canción',
                artist: raw.artist || '',
                album: raw.album || '',
                year: raw.year || cachedMeta?.y || cachedMeta?.year || '',
                genre: raw.genre || cachedMeta?.g || cachedMeta?.genre || '',
                metaChecked: Boolean(raw.metaChecked || cachedMeta?.d),
                cover: raw.cover || '',
                durationMs: raw.durationMs || 0,
                url: finalUrl,
                videoId: finalVid,
                ytTitle: finalYtTitle
              };
              merged.push(newEntry);
              existingMap.set(key, newEntry);
            }
          }
          return { ...l, tracks: merged };
        })
      };
    });

    showToast(`Guardadas en "${listName}"`, 'success');
  }, [myListsState.defaultListId, resolvedUrlCache, trackMetaCache, showToast]);

  // Direct Heart Favorite Check & Toggle -> Permanent 'Favoritas' list (`mylist-favs`)
  const favTrackKeySet = React.useMemo(() => {
    const favList = myListsState.lists.find((l) => l.id === 'mylist-favs');
    const set = new Set();
    for (const t of favList?.tracks || []) {
      set.add(`${(t.artist || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}`);
    }
    return set;
  }, [myListsState.lists]);

  const isFavoriteTrack = useCallback(
    (track) => {
      if (!track?.title) return false;
      const key = `${(track.artist || '').trim().toLowerCase()}::${track.title.trim().toLowerCase()}`;
      return favTrackKeySet.has(key);
    },
    [favTrackKeySet]
  );

  const toggleFavoriteTrack = useCallback(
    (track) => {
      if (!track?.title) return;
      const key = `${(track.artist || '').trim().toLowerCase()}::${track.title.trim().toLowerCase()}`;
      const alreadyFav = favTrackKeySet.has(key);

      if (alreadyFav) {
        setMyListsState((prev) => ({
          ...prev,
          lists: prev.lists.map((l) =>
            l.id === 'mylist-favs'
              ? {
                  ...l,
                  tracks: l.tracks.filter(
                    (t) =>
                      `${(t.artist || '').trim().toLowerCase()}::${(t.title || '').trim().toLowerCase()}` !== key
                  )
                }
              : l
          )
        }));
        showToast(`Quitada de Favoritas: ${track.title}`, 'info');
      } else {
        addTracksToMyList([track], 'mylist-favs');
      }
    },
    [favTrackKeySet, addTracksToMyList, showToast]
  );

  // Allow manual editing of Year & Genre on any track in Mis Listas
  const updateTrackMetaInMyList = useCallback((listId, trackId, patch) => {
    setMyListsState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) =>
        l.id === listId
          ? { ...l, tracks: l.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)) }
          : l
      )
    }));
  }, []);

  const requestAddToMyList = useCallback((tracksArray, labelTitle = 'Selección') => {
    if (!tracksArray?.length) {
      showToast('No hay canciones seleccionadas para añadir a Mis Listas.', 'error');
      return;
    }
    setPendingListPayload({ title: labelTitle, tracks: tracksArray });
  }, [showToast]);

  const removeTrackFromMyList = useCallback((listId, trackId) => {
    setMyListsState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) =>
        l.id === listId ? { ...l, tracks: l.tracks.filter((t) => t.id !== trackId) } : l
      )
    }));
  }, []);

  const clearMyList = useCallback((listId) => {
    setMyListsState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) => (l.id === listId ? { ...l, tracks: [] } : l))
    }));
  }, []);

  // Playback Controls — Checks `resolvedUrlCache` FIRST so a song is NEVER requested twice, and immediately writes resolved URLs back to the song row!
  const ensureTrackPlayable = useCallback(
    async (track) => {
      const existingVid =
        track.videoId ||
        track.ytMatch?.videoId ||
        (track.url && track.url.includes('v=')
          ? (() => {
              try {
                return new URL(track.url).searchParams.get('v');
              } catch {
                return '';
              }
            })()
          : '');
      const existingUrl = track.url || track.ytMatch?.url || (existingVid ? `https://www.youtube.com/watch?v=${existingVid}` : '');

      if (existingVid && existingUrl) {
        propagateResolvedUrl(track.artist, track.title, {
          url: existingUrl,
          videoId: existingVid,
          title: track.ytTitle || track.ytMatch?.title || track.title,
          channel: track.ytMatch?.channel || 'YouTube',
          precision: track.ytMatch?.precision || 'match'
        });
        return { ...track, videoId: existingVid, url: existingUrl };
      }

      // Check permanent local `resolvedUrlCache` before touching the Worker!
      const cachedMatch = lookupResolvedYtMatch(track.artist, track.title);
      if (cachedMatch?.videoId) {
        propagateResolvedUrl(track.artist, track.title, cachedMatch, cachedMatch.alternatives || []);
        return {
          ...track,
          videoId: cachedMatch.videoId,
          url: cachedMatch.url,
          ytTitle: cachedMatch.title
        };
      }

      const res = await workerFetch('/api/youtube/match', {
        method: 'POST',
        body: JSON.stringify({
          title: track.title,
          artist: track.artist,
          album: track.album || '',
          durationMs: track.durationMs || 0,
          preferMode: config.preferMode
        })
      });
      if (!res.bestMatch?.videoId) {
        throw new Error(`No se encontró audio en YouTube para "${track.title}"`);
      }
      propagateResolvedUrl(track.artist, track.title, res.bestMatch, res.alternatives || []);
      return {
        ...track,
        videoId: res.bestMatch.videoId,
        url: res.bestMatch.url,
        ytTitle: res.bestMatch.title
      };
    },
    [workerFetch, config.preferMode, lookupResolvedYtMatch, propagateResolvedUrl]
  );

  const playQueueAt = useCallback(
    async (queueList, startIndex = 0, sessionMeta = null) => {
      if (!queueList?.length || startIndex < 0 || startIndex >= queueList.length) return;
      try {
        const target = queueList[startIndex];
        const readyTrack = await ensureTrackPlayable(target);
        const updatedQueue = queueList.map((item, idx) => (idx === startIndex ? readyTrack : item));
        setPlayerQueue(updatedQueue);
        setPlayerIndex(startIndex);
        setIsPlaying(true);
        logLocalPlay(readyTrack);

        // Persist into "Reproducción" session so changing tabs or hitting STOP never loses your playlist, played songs, or upcoming queue!
        setPlaybackSession((prev) => {
          const isSameQueue =
            !sessionMeta &&
            prev.queue.length === updatedQueue.length &&
            prev.queue[0]?.title === updatedQueue[0]?.title;

          const basePlayed = isSameQueue ? prev.playedIndices || [] : [];
          const nextPlayed = Array.from(new Set([...basePlayed, startIndex]));

          return {
            sourceTitle:
              sessionMeta?.title ||
              (isSameQueue && prev.sourceTitle) ||
              readyTrack.album ||
              readyTrack.artist ||
              'Cola en Reproducción',
            sourceSubtitle:
              sessionMeta?.subtitle ||
              (isSameQueue && prev.sourceSubtitle) ||
              `${updatedQueue.length} pistas en cola`,
            sourceCover:
              sessionMeta?.cover ||
              (isSameQueue && prev.sourceCover) ||
              readyTrack.cover ||
              '',
            queue: updatedQueue,
            lastIndex: startIndex,
            playedIndices: nextPlayed,
            isStopped: false,
            updatedAt: Date.now()
          };
        });
      } catch (err) {
        showToast(err.message || 'No se pudo reproducir la pista', 'error');
      }
    },
    [ensureTrackPlayable, showToast, logLocalPlay]
  );

  const playSingleTrack = useCallback(
    async (track, metaTitle = '') => {
      await playQueueAt([track], 0, {
        title: metaTitle || `${track.artist ? track.artist + ' — ' : ''}${track.title}`,
        subtitle: 'Reproducción individual',
        cover: track.cover || ''
      });
    },
    [playQueueAt]
  );

  // Preload / Prefetch Next Track in Queue when <= 10 seconds remain!
  // Resolves the upcoming song's YouTube `videoId` & `url` in advance and returns the ready track so MiniPlayer can warm-buffer it in a hidden YT player!
  const prefetchingIdxRef = useRef(-1);
  const prefetchNextTrack = useCallback(async () => {
    if (!playerQueue.length || !autoAdvance) return null;
    let nextIdx = playerIndex + 1;
    if (nextIdx >= playerQueue.length) {
      if (loopQueue && playerQueue.length > 1) {
        nextIdx = 0;
      } else {
        return null;
      }
    }
    const candidate = playerQueue[nextIdx];
    if (!candidate) return null;
    if (candidate.videoId && candidate.url) {
      return { track: candidate, index: nextIdx };
    }
    if (prefetchingIdxRef.current === nextIdx) return null;
    prefetchingIdxRef.current = nextIdx;

    try {
      const ready = await ensureTrackPlayable(candidate);
      setPlayerQueue((prev) =>
        prev.map((item, idx) => (idx === nextIdx ? { ...item, ...ready } : item))
      );
      setPlaybackSession((prev) =>
        prev?.queue?.length
          ? {
              ...prev,
              queue: prev.queue.map((item, idx) => (idx === nextIdx ? { ...item, ...ready } : item))
            }
          : prev
      );
      return { track: ready, index: nextIdx };
    } catch {
      return null;
    } finally {
      if (prefetchingIdxRef.current === nextIdx) {
        prefetchingIdxRef.current = -1;
      }
    }
  }, [playerQueue, playerIndex, autoAdvance, loopQueue, ensureTrackPlayable]);

  const playNext = useCallback(async () => {
    if (!playerQueue.length) return;
    const nextIdx = playerIndex + 1;
    if (nextIdx < playerQueue.length) {
      await playQueueAt(playerQueue, nextIdx);
    } else if (loopQueue && playerQueue.length > 0) {
      await playQueueAt(playerQueue, 0);
    } else {
      setIsPlaying(false);
    }
  }, [playerQueue, playerIndex, loopQueue, playQueueAt]);

  const playPrev = useCallback(async () => {
    if (!playerQueue.length) return;
    let prevIdx = 0;
    if (playerIndex > 0) {
      prevIdx = playerIndex - 1;
    } else if (loopQueue && playerQueue.length > 1) {
      prevIdx = playerQueue.length - 1;
    } else {
      prevIdx = 0;
    }
    await playQueueAt(playerQueue, prevIdx);
  }, [playerQueue, playerIndex, loopQueue, playQueueAt]);

  // STOP hides the bottom MiniPlayer bar, while preserving `playbackSession` in the Reproducción section ready to continue!
  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    setPlayerIndex(-1);
    setPlayerQueue([]);
    setPlaybackSession((prev) =>
      prev?.queue?.length ? { ...prev, isStopped: true, updatedAt: Date.now() } : prev
    );
  }, []);

  const resumePlaybackSession = useCallback(
    async (customIndex = null) => {
      if (!playbackSession?.queue?.length) return;
      const idx =
        customIndex !== null
          ? customIndex
          : Math.min(playbackSession.queue.length - 1, Math.max(0, playbackSession.lastIndex || 0));
      await playQueueAt(playbackSession.queue, idx, {
        title: playbackSession.sourceTitle,
        subtitle: playbackSession.sourceSubtitle,
        cover: playbackSession.sourceCover
      });
    },
    [playbackSession, playQueueAt]
  );

  const clearPlaybackSession = useCallback(() => {
    stopPlayback();
    setPlaybackSession({
      sourceTitle: '',
      sourceSubtitle: '',
      sourceCover: '',
      queue: [],
      lastIndex: 0,
      playedIndices: [],
      isStopped: true,
      updatedAt: null
    });
  }, [stopPlayback]);

  // Storage & JSON Backup
  const enablePersistentStorage = useCallback(async () => {
    const res = await requestPersistentStorage();
    await refreshStorageTelemetry();
    if (res.granted) {
      showToast('Almacenamiento persistente IndexedDB activado en el navegador', 'success');
    } else {
      showToast(
        'El navegador gestiona la persistencia automáticamente (instala la PWA para blindaje permanente).',
        'info'
      );
    }
    return res.granted;
  }, [refreshStorageTelemetry, showToast]);

  const cleanTemporaryData = useCallback(async () => {
    await cleanUnnecessaryStorage();
    localStorage.removeItem(STORAGE_KEYS.COVER_URL_CACHE);
    setCoverUrlCache({});
    setHistory((prev) => prev.filter((h) => h.status !== 'searched'));
    await refreshStorageTelemetry();
    showToast('Cachés temporales y búsquedas sueltas limpiadas', 'success');
  }, [refreshStorageTelemetry, showToast]);

  const exportFullBackupJson = useCallback(() => {
    const payload = {
      app: 'SonarSync',
      version: '2.7',
      exportedAt: new Date().toISOString(),
      theme,
      themeModesMap,
      themeWallpapersMap,
      customWallpapers,
      themeDimsMap,
      sidebarGlass,
      themeColorsMap,
      config,
      crateState,
      myListsState,
      trackMetaCache,
      resolvedUrlCache,
      playbackSession,
      history,
      userStats,
      quotaStats
    };
    const dateTag = new Date().toISOString().slice(0, 10);
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `SonarSync_Backup_${dateTag}.json`,
      'application/json;charset=utf-8'
    );
    showToast('Copia completa exportada en JSON', 'success');
  }, [
    theme,
    mode,
    themeWallpapersMap,
    customWallpapers,
    wallpaperDim,
    sidebarGlass,
    themeColorsMap,
    config,
    crateState,
    myListsState,
    history,
    quotaStats,
    showToast
  ]);

  const importFullBackupJson = useCallback(
    async (jsonText) => {
      const parsed = JSON.parse(jsonText);
      if (!parsed || (parsed.app !== 'SonarSync' && !parsed.config && !parsed.crateState)) {
        throw new Error('El archivo JSON no parece una copia válida de SonarSync.');
      }
      if (parsed.theme) setThemeState(parsed.theme);
      if (parsed.themeModesMap) setThemeModesMap(parsed.themeModesMap);
      if (parsed.themeWallpapersMap) {
        setThemeWallpapersMap(parsed.themeWallpapersMap);
      } else if (parsed.wallpaper) {
        setThemeWallpapersMap((prev) => ({ ...prev, [parsed.theme || theme]: parsed.wallpaper }));
      }
      if (Array.isArray(parsed.customWallpapers)) {
        setCustomWallpapers(parsed.customWallpapers);
        await idbSet(STORAGE_KEYS.CUSTOM_WALLPAPERS, parsed.customWallpapers);
      }
      if (parsed.themeDimsMap) setThemeDimsMap(parsed.themeDimsMap);
      if (parsed.sidebarGlass) setSidebarGlass(parsed.sidebarGlass);
      if (parsed.themeColorsMap) setThemeColorsMap(parsed.themeColorsMap);
      if (parsed.config) setConfig((prev) => ({ ...prev, ...parsed.config }));
      if (parsed.crateState?.crates?.length) setCrateState(parsed.crateState);
      if (parsed.myListsState?.lists?.length) setMyListsState(normalizeMyLists(parsed.myListsState));
      if (parsed.trackMetaCache) setTrackMetaCache(parsed.trackMetaCache);
      if (parsed.resolvedUrlCache) setResolvedUrlCache(parsed.resolvedUrlCache);
      if (parsed.playbackSession?.queue) setPlaybackSession(parsed.playbackSession);
      if (Array.isArray(parsed.history)) setHistory(parsed.history);
      if (parsed.userStats && typeof parsed.userStats === 'object') setUserStats((prev) => ({ ...prev, ...parsed.userStats }));
      await refreshStorageTelemetry();
      showToast('Configuración, fondos, listas y bandejas importadas', 'success');
    },
    [refreshStorageTelemetry, showToast, theme]
  );

  const lockApp = useCallback(() => setIsUnlocked(false), []);

  const activeCrateObj =
    crateState.crates.find((c) => c.id === crateState.activeViewCrateId) ||
    crateState.crates.find((c) => c.id === crateState.defaultCrateId) ||
    crateState.crates[0];

  const crate = activeCrateObj?.packages || [];
  const totalAllCratesTracks = crateState.crates.reduce(
    (sum, c) => sum + c.packages.reduce((s, p) => s + (p.tracks?.length || 0), 0),
    0
  );

  const activeMyListObj =
    myListsState.lists.find((l) => l.id === myListsState.activeListId) ||
    myListsState.lists.find((l) => l.id === myListsState.defaultListId) ||
    myListsState.lists[0];

  const totalAllMyListsTracks = myListsState.lists.reduce(
    (sum, l) => sum + (l.tracks?.length || 0),
    0
  );

  const totalConfiguredKeys = (workerKeyInfo.cfKeysCount || 0) + (config.extraYoutubeKeys?.length || 0);
  const estimatedDailyQuota = totalConfiguredKeys > 0 ? totalConfiguredKeys * 98 : 0;

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        navigateSection,
        pushNavCheckpoint,
        theme,
        setTheme,
        mode,
        setMode,
        wallpaper,
        setWallpaper,
        themeWallpapersMap,
        allWallpapers,
        customWallpapers,
        resolveWallpaperObj,
        addCustomWallpaperFromFile,
        removeCustomWallpaper,
        wallpaperDim,
        setWallpaperDim,
        sidebarGlass,
        setSidebarGlass,
        themeColorsMap,
        updateCurrentThemeColors,
        resetCurrentThemeColors,
        config,
        setConfig,
        isUnlocked,
        authChecking,
        verifyUnlock,
        lockApp,
        jdOnline,
        refreshJDStatus,
        workerKeyInfo,
        totalConfiguredKeys,
        quotaStats,
        estimatedDailyQuota,
        workerFetch,
        propagateResolvedUrl,
        propagateTrackMetadata,
        trackMetaCache,
        lookupCachedTrackMeta,
        resolvedUrlCache,
        lookupResolvedYtMatch,
        syncStatus,
        hasUnsyncedChanges,
        lastSyncedAt,
        syncNow,
        coverUrlCache,
        lookupCachedCoverUrl,
        rememberCoverUrls,
        themeModesMap,
        themeDimsMap,
        currentCollection,
        setCurrentCollection,
        artistView,
        setArtistView,
        discFilter,
        setDiscFilter,
        loadingCollection,
        setLoadingCollection,
        workspaceResetTick,
        resetWorkspace,
        confirmState,
        askConfirm,
        closeConfirm,
        crate,
        activeCrateObj,
        crateState,
        totalAllCratesTracks,
        createCrate,
        renameCrate,
        renamePackageInCrate,
        renameTrackInCrate,
        deleteCrate,
        setDefaultCrate,
        setActiveViewCrateId,
        pendingCratePackage,
        setPendingCratePackage,
        requestAddToCrate,
        addPackageToCrate,
        removePackageFromCrate,
        clearCrate,
        myListsState,
        activeMyListObj,
        totalAllMyListsTracks,
        createMyList,
        renameMyList,
        renameTrackInMyList,
        setDefaultMyList,
        setActiveMyListId,
        deleteMyList,
        addTracksToMyList,
        pendingListPayload,
        setPendingListPayload,
        requestAddToMyList,
        removeTrackFromMyList,
        clearMyList,
        isFavoriteTrack,
        toggleFavoriteTrack,
        updateTrackMetaInMyList,
        playerQueue,
        setPlayerQueue,
        playerIndex,
        isPlaying,
        setIsPlaying,
        autoAdvance,
        setAutoAdvance,
        loopQueue,
        setLoopQueue,
        playSingleTrack,
        playQueueAt,
        playNext,
        playPrev,
        prefetchNextTrack,
        stopPlayback,
        playbackSession,
        resumePlaybackSession,
        clearPlaybackSession,
        storageInfo,
        refreshStorageTelemetry,
        enablePersistentStorage,
        cleanTemporaryData,
        exportFullBackupJson,
        importFullBackupJson,
        userStats,
        addListeningMinutes,
        logCarAudioFix,
        history,
        setHistory,
        recordHistory,
        updateHistoryStatus,
        toast,
        showToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
