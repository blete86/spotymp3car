import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { checkJDownloaderLocal } from '../utils/jdownloader';
import { LEGACY_REMOVED_THEMES, getThemeMeta, getWallpaperMeta } from '../utils/themes';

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

export function AppProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME) || localStorage.getItem('sonarsync_theme_v2');
    if (!saved || LEGACY_REMOVED_THEMES.includes(saved)) return 'melodies';
    return getThemeMeta(saved).id;
  });

  const [mode, setMode] = useState(() => localStorage.getItem(STORAGE_KEYS.MODE) || 'dark');
  const [wallpaper, setWallpaper] = useState(() => localStorage.getItem(STORAGE_KEYS.WALLPAPER) || 'default');

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
    if (nextTheme === 'daylight') {
      setMode('light');
    }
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

  // Search / Workspace states (cleared automatically when switching sections!)
  const [currentCollection, setCurrentCollection] = useState(null);
  const [artistView, setArtistView] = useState(null);
  const [loadingCollection, setLoadingCollection] = useState(false);
  const [workspaceResetTick, setWorkspaceResetTick] = useState(0);

  const resetWorkspace = useCallback(() => {
    setCurrentCollection(null);
    setArtistView(null);
    setWorkspaceResetTick((t) => t + 1);
  }, []);

  // Global Confirmation Dialog State (Mandatory for every delete/empty action)
  const [confirmState, setConfirmState] = useState(null);
  const askConfirm = useCallback(({ title, message, confirmLabel = 'Confirmar', danger = true, onConfirm }) => {
    setConfirmState({ title, message, confirmLabel, danger, onConfirm });
  }, []);
  const closeConfirm = useCallback(() => setConfirmState(null), []);

  // Multi-Crate State (Bandejas JD)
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
      const v1 = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEGACY_CRATE));
      if (Array.isArray(v1) && v1.length > 0) {
        return {
          crates: [{ id: 'default', name: 'Bandeja Principal', packages: v1 }],
          defaultCrateId: 'default',
          activeViewCrateId: 'default'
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

  // "Mis Listas" State (Personal Playlists with persistent YouTube URLs & Playback)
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

  // Global Always-Visible Playback Deck Queue
  const [playerQueue, setPlayerQueue] = useState([]); // Array of { id, title, artist, cover, videoId, url, durationMs }
  const [playerIndex, setPlayerIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true); // Continuous multi-track playback vs single song
  const [loopQueue, setLoopQueue] = useState(false);

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY)) || [];
    } catch {
      return [];
    }
  });

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3400 ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', mode);
    localStorage.setItem(STORAGE_KEYS.MODE, mode);
  }, [mode]);

  // Apply custom smoky wallpaper or theme default
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WALLPAPER, wallpaper);
    const meta = getWallpaperMeta(wallpaper);
    if (meta && meta.url) {
      document.documentElement.style.setProperty('--custom-wallpaper', `url('${meta.url}')`);
      document.body.classList.add('has-custom-wallpaper');
    } else {
      document.documentElement.style.removeProperty('--custom-wallpaper');
      document.body.classList.remove('has-custom-wallpaper');
    }
  }, [wallpaper]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CRATE, JSON.stringify(crateState));
  }, [crateState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PLAYLISTS, JSON.stringify(myListsState));
  }, [myListsState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.QUOTA, JSON.stringify(quotaStats));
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

  // Sync newly resolved YouTube URLs automatically into "Mis Listas" & "History" so saved tracks always keep their URL!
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

  // History management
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

  // =========================================================================
  // MULTI-CRATE (BANDEJAS JDOWNLOADER) + INLINE RENAME OF CRATES, PACKAGES & TRACKS
  // =========================================================================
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
    showToast('Nombre del álbum/playlist actualizado en la bandeja', 'success');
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

  // =========================================================================
  // "MIS LISTAS" (PERSONAL PLAYLISTS WITH PERSISTENT YOUTUBE URLS)
  // =========================================================================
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
              // If already in list without URL and incoming has URL, upgrade it so URL is preserved!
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

  // =========================================================================
  // GLOBAL ALWAYS-VISIBLE PLAYER DECK (AUTO-RESOLVES URL IF MISSING!)
  // =========================================================================
  const ensureTrackPlayable = useCallback(
    async (track) => {
      if (track.videoId) return track;
      if (track.url && track.url.includes('v=')) {
        try {
          const vid = new URL(track.url).searchParams.get('v');
          if (vid) return { ...track, videoId: vid };
        } catch {}
      }
      // On-demand Smart Match so user can listen immediately from Mis Listas / Historial!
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
        theme,
        setTheme,
        mode,
        setMode,
        wallpaper,
        setWallpaper,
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
        // Global Player Deck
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
