import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { checkJDownloaderLocal, triggerDownload } from '../utils/jdownloader';
import {
  LEGACY_REMOVED_THEMES,
  COLOR_PRESETS,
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
  LEGACY_CRATE: 'sonarsync_crate_v1',
  PLAYLISTS: 'sonarsync_mylists_v1',
  HISTORY: 'sonarsync_history_v1',
  THEME: 'sonarsync_theme_v3',
  MODE: 'sonarsync_mode_v3',
  WALLPAPER: 'sonarsync_wallpaper_v1',
  WALLPAPER_OPACITY: 'sonarsync_wallpaper_dim_v1',
  THEME_COLORS: 'sonarsync_theme_colors_v1',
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

/**
 * Updates browser <link rel="icon"> dynamically with the active theme's primary & secondary colors
 */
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
  const [activeTab, setActiveTab] = useState('workspace');

  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME) || localStorage.getItem('sonarsync_theme_v2');
    if (!saved || LEGACY_REMOVED_THEMES.includes(saved)) return 'melodies';
    return getThemeMeta(saved).id;
  });

  const [mode, setMode] = useState(() => localStorage.getItem(STORAGE_KEYS.MODE) || 'dark');
  const [wallpaper, setWallpaper] = useState(() => localStorage.getItem(STORAGE_KEYS.WALLPAPER) || 'default');
  const [wallpaperDim, setWallpaperDim] = useState(() => {
    const v = Number(localStorage.getItem(STORAGE_KEYS.WALLPAPER_OPACITY));
    return !isNaN(v) && v >= 20 && v <= 90 ? v : 62;
  });

  // Per-theme custom color / gradient map: { [themeId]: { presetId, customPrimary, customSecondary, useGradient } }
  const [themeColorsMap, setThemeColorsMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.THEME_COLORS)) || {};
    } catch {
      return {};
    }
  });

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
    if (nextTheme === 'daylight') {
      setMode('light');
    }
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

  // Workspace states + discFilter lifted so Browser Back/Forward restores exact sub-view!
  const [currentCollection, setCurrentCollection] = useState(null);
  const [artistView, setArtistView] = useState(null);
  const [discFilter, setDiscFilter] = useState('playlist');
  const [loadingCollection, setLoadingCollection] = useState(false);
  const [workspaceResetTick, setWorkspaceResetTick] = useState(0);

  // Browser History Stack Synchronization (Mouse Back/Forward & Mobile Swipe Back!)
  const isPoppingHistoryRef = useRef(false);
  const navSnapshotRef = useRef(null);

  useEffect(() => {
    navSnapshotRef.current = {
      activeTab,
      currentCollection,
      artistView,
      discFilter
    };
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

  // Initialize base history entry and listen to popstate (Mouse Back / Mobile Back)
  useEffect(() => {
    try {
      if (!window.history.state?.sonarCheckpoint) {
        window.history.replaceState(
          {
            sonarCheckpoint: true,
            activeTab: 'workspace',
            currentCollection: null,
            artistView: null,
            discFilter: 'playlist'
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

  // Global Confirmation Dialog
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

  // Mis Listas State
  const [myListsState, setMyListsState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.PLAYLISTS));
      if (saved && Array.isArray(saved.lists) && saved.lists.length > 0) {
        return {
          lists: saved.lists,
          defaultListId: saved.defaultListId || saved.lists[0].id,
          activeListId: saved.activeListId || saved.defaultListId || saved.lists[0].id
        };
      }
    } catch {}
    return {
      lists: [{ id: 'mylist-favs', name: 'Mis Favoritas', tracks: [] }],
      defaultListId: 'mylist-favs',
      activeListId: 'mylist-favs'
    };
  });

  const [pendingListPayload, setPendingListPayload] = useState(null);

  // Playback Control Deck (ONLY VISIBLE WHEN PLAYBACK IS IN COURSE, WITH STOP BUTTON!)
  const [playerQueue, setPlayerQueue] = useState([]);
  const [playerIndex, setPlayerIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [loopQueue, setLoopQueue] = useState(false);

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY)) || [];
    } catch {
      return [];
    }
  });

  // IndexedDB Persistence Telemetry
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
    setStorageInfo({
      persisted,
      ...est
    });
  }, []);

  // Hydrate from IndexedDB if localStorage was wiped by browser
  useEffect(() => {
    (async () => {
      try {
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
          if (idbPl?.lists?.length) setMyListsState(idbPl);
        }
        if (!localStorage.getItem(STORAGE_KEYS.HISTORY)) {
          const idbHi = await idbGet(STORAGE_KEYS.HISTORY);
          if (Array.isArray(idbHi) && idbHi.length) setHistory(idbHi);
        }
      } catch {}
      refreshStorageTelemetry();
    })();
  }, [refreshStorageTelemetry]);

  // Apply Theme, Mode, Dynamic Colors/Gradients & Live Brand Icon / Favicon!
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-mode', mode);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
    localStorage.setItem(STORAGE_KEYS.MODE, mode);
    localStorage.setItem(STORAGE_KEYS.THEME_COLORS, JSON.stringify(themeColorsMap));
    idbSet(STORAGE_KEYS.THEME, theme);
    idbSet(STORAGE_KEYS.MODE, mode);
    idbSet(STORAGE_KEYS.THEME_COLORS, themeColorsMap);

    const meta = getThemeMeta(theme);
    const customEntry = themeColorsMap[theme];

    // Clear previous inline overrides first so theme defaults compute cleanly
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
  }, [theme, mode, themeColorsMap]);

  // Apply Dedicated Wallpaper state
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WALLPAPER, wallpaper);
    localStorage.setItem(STORAGE_KEYS.WALLPAPER_OPACITY, String(wallpaperDim));
    idbSet(STORAGE_KEYS.WALLPAPER, wallpaper);
    if (wallpaper && wallpaper !== 'default') {
      document.body.classList.add('has-custom-wallpaper');
    } else {
      document.body.classList.remove('has-custom-wallpaper');
    }
  }, [wallpaper, wallpaperDim]);

  // Sync states to both localStorage and IndexedDB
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

  const propagateResolvedUrl = useCallback((artist, title, ytMatch) => {
    if (!ytMatch?.url || !title) return;
    const normA = (artist || '').trim().toLowerCase();
    const normT = title.trim().toLowerCase();

    setMyListsState((prev) => {
      let changed = false;
      const nextLists = prev.lists.map((lst) => {
        let listChanged = false;
        const nextTracks = lst.tracks.map((trk) => {
          if (
            !trk.url &&
            trk.title?.trim().toLowerCase() === normT &&
            (!normA || trk.artist?.trim().toLowerCase() === normA)
          ) {
            changed = true;
            listChanged = true;
            return {
              ...trk,
              url: ytMatch.url,
              videoId: ytMatch.videoId,
              ytTitle: ytMatch.title
            };
          }
          return trk;
        });
        return listChanged ? { ...lst, tracks: nextTracks } : lst;
      });
      return changed ? { ...prev, lists: nextLists } : prev;
    });
  }, []);

  const recordHistory = useCallback((entry) => {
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
    setMyListsState((prev) => {
      if (prev.lists.length <= 1) {
        showToast('Debe existir al menos una lista en Mis Listas.', 'error');
        return prev;
      }
      const rem = prev.lists.filter((l) => l.id !== id);
      const nextDef = prev.defaultListId === id ? rem[0].id : prev.defaultListId;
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

            if (existingMap.has(key)) {
              const prevTrk = existingMap.get(key);
              if (!prevTrk.url && incomingUrl) {
                const idx = merged.findIndex((m) => m.id === prevTrk.id);
                if (idx >= 0) {
                  merged[idx] = {
                    ...prevTrk,
                    url: incomingUrl,
                    videoId: incomingVid,
                    ytTitle: incomingYtTitle
                  };
                }
              }
            } else {
              const newEntry = {
                id: raw.id || `mlt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                title: raw.title || 'Canción',
                artist: raw.artist || '',
                album: raw.album || '',
                cover: raw.cover || '',
                durationMs: raw.durationMs || 0,
                url: incomingUrl,
                videoId: incomingVid,
                ytTitle: incomingYtTitle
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
  }, [myListsState.defaultListId, showToast]);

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

  // Playback Controls (including complete STOP that closes the control deck!)
  const ensureTrackPlayable = useCallback(
    async (track) => {
      if (track.videoId) return track;
      if (track.url && track.url.includes('v=')) {
        try {
          const vid = new URL(track.url).searchParams.get('v');
          if (vid) return { ...track, videoId: vid };
        } catch {}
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
      propagateResolvedUrl(track.artist, track.title, res.bestMatch);
      return {
        ...track,
        videoId: res.bestMatch.videoId,
        url: res.bestMatch.url,
        ytTitle: res.bestMatch.title
      };
    },
    [workerFetch, config.preferMode, propagateResolvedUrl]
  );

  const playQueueAt = useCallback(
    async (queueList, startIndex = 0) => {
      if (!queueList?.length || startIndex < 0 || startIndex >= queueList.length) return;
      try {
        const target = queueList[startIndex];
        const readyTrack = await ensureTrackPlayable(target);
        const updatedQueue = queueList.map((item, idx) => (idx === startIndex ? readyTrack : item));
        setPlayerQueue(updatedQueue);
        setPlayerIndex(startIndex);
        setIsPlaying(true);
      } catch (err) {
        showToast(err.message || 'No se pudo reproducir la pista', 'error');
      }
    },
    [ensureTrackPlayable, showToast]
  );

  const playSingleTrack = useCallback(
    async (track) => {
      await playQueueAt([track], 0);
    },
    [playQueueAt]
  );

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
    const prevIdx = playerIndex > 0 ? playerIndex - 1 : 0;
    await playQueueAt(playerQueue, prevIdx);
  }, [playerQueue, playerIndex, playQueueAt]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    setPlayerIndex(-1);
    setPlayerQueue([]);
  }, []);

  // Persistent Storage & Backup JSON Export/Import Actions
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
    // Remove old 'searched'-only entries while keeping 'pending' & 'sent'
    setHistory((prev) => prev.filter((h) => h.status !== 'searched'));
    await refreshStorageTelemetry();
    showToast('Cachés temporales y búsquedas sueltas innecesarias limpiadas', 'success');
  }, [refreshStorageTelemetry, showToast]);

  const exportFullBackupJson = useCallback(() => {
    const payload = {
      app: 'SonarSync',
      version: '1.8',
      exportedAt: new Date().toISOString(),
      theme,
      mode,
      wallpaper,
      wallpaperDim,
      themeColorsMap,
      config,
      crateState,
      myListsState,
      history,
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
    wallpaper,
    wallpaperDim,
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
      if (parsed.mode) setMode(parsed.mode);
      if (parsed.wallpaper) setWallpaper(parsed.wallpaper);
      if (parsed.wallpaperDim) setWallpaperDim(Number(parsed.wallpaperDim) || 62);
      if (parsed.themeColorsMap) setThemeColorsMap(parsed.themeColorsMap);
      if (parsed.config) setConfig((prev) => ({ ...prev, ...parsed.config }));
      if (parsed.crateState?.crates?.length) setCrateState(parsed.crateState);
      if (parsed.myListsState?.lists?.length) setMyListsState(parsed.myListsState);
      if (Array.isArray(parsed.history)) setHistory(parsed.history);
      await refreshStorageTelemetry();
      showToast('Configuración, listas y bandejas importadas correctamente', 'success');
    },
    [refreshStorageTelemetry, showToast]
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
        wallpaperDim,
        setWallpaperDim,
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
        // Multi-Crate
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
        // Mis Listas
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
        // Global Player Deck (Hidden when idle!)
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
        stopPlayback,
        // Storage & Backup JSON
        storageInfo,
        refreshStorageTelemetry,
        enablePersistentStorage,
        cleanTemporaryData,
        exportFullBackupJson,
        importFullBackupJson,
        // History & Toast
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
