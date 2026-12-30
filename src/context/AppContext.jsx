import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { checkJDownloaderLocal } from '../utils/jdownloader';
import { LEGACY_REMOVED_THEMES, getThemeMeta } from '../utils/themes';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  CONFIG: 'sonarsync_config_v1',
  CRATE: 'sonarsync_crate_v2',
  LEGACY_CRATE: 'sonarsync_crate_v1',
  HISTORY: 'sonarsync_history_v1',
  THEME: 'sonarsync_theme_v3',
  MODE: 'sonarsync_mode_v3',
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
  preferMode: 'audio', // 'audio' | 'video'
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

  // Cloudflare Worker API key inventory reported by /api/ping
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

  const [currentCollection, setCurrentCollection] = useState(null);
  const [loadingCollection, setLoadingCollection] = useState(false);

  // Multi-Crate State: supports unlimited named crates + default crate + choice modal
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
      if (v1 && Array.isArray(v1.crates) && v1.crates.length > 0) {
        return {
          crates: v1.crates,
          defaultCrateId: v1.defaultCrateId || v1.crates[0].id,
          activeViewCrateId: v1.defaultCrateId || v1.crates[0].id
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

  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY)) || [];
    } catch {
      return [];
    }
  });

  const [previewTrack, setPreviewTrack] = useState(null);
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

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CRATE, JSON.stringify(crateState));
  }, [crateState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.QUOTA, JSON.stringify(quotaStats));
  }, [quotaStats]);

  // Subtle physical scroll-velocity tilt
  useEffect(() => {
    let lastY = window.scrollY;
    let rafId = null;
    let resetTimer = null;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const dy = window.scrollY - lastY;
        lastY = window.scrollY;
        const tilt = Math.max(-0.55, Math.min(0.55, dy * 0.014));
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
        setWorkerKeyInfo((prev) => ({
          ...prev,
          cfKeysCount: data.cfKeysCount
        }));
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

  // Multi-Crate CRUD Actions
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
  }, []);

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

  // Opens choice dialog so user can pick Default Crate or any other Crate (or create a new one)
  const requestAddToCrate = useCallback((pkg) => {
    if (!pkg || !pkg.tracks?.length) {
      showToast('No hay pistas con enlace listas para añadir.', 'error');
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

  const totalConfiguredKeys = (workerKeyInfo.cfKeysCount || 0) + (config.extraYoutubeKeys?.length || 0);
  const estimatedDailyQuota = totalConfiguredKeys > 0 ? totalConfiguredKeys * 98 : 0;

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        mode,
        setMode,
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
        currentCollection,
        setCurrentCollection,
        loadingCollection,
        setLoadingCollection,
        crate,
        activeCrateObj,
        crateState,
        totalAllCratesTracks,
        createCrate,
        renameCrate,
        deleteCrate,
        setDefaultCrate,
        setActiveViewCrateId,
        pendingCratePackage,
        setPendingCratePackage,
        requestAddToCrate,
        addPackageToCrate,
        removePackageFromCrate,
        clearCrate,
        history,
        setHistory,
        recordHistory,
        updateHistoryStatus,
        previewTrack,
        setPreviewTrack,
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
