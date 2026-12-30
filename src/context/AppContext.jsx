import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { checkJDownloaderLocal } from '../utils/jdownloader';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  CONFIG: 'sonarsync_config_v1',
  CRATE: 'sonarsync_crate_v1',
  HISTORY: 'sonarsync_history_v1',
  THEME: 'sonarsync_theme_v2',
  MODE: 'sonarsync_mode_v2',
  QUOTA: 'sonarsync_quota_v2'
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
  jdMediaMode: 'all', // 'all' | 'audio' | 'video' | 'no-images'
  cleanStudioFilter: true,
  cdNumbering: true,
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
  const [theme, setTheme] = useState(() => localStorage.getItem(STORAGE_KEYS.THEME) || 'broadcast');
  const [mode, setMode] = useState(() => localStorage.getItem(STORAGE_KEYS.MODE) || 'dark');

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

  const [quotaStats, setQuotaStats] = useState(() => {
    const today = todayKey();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.QUOTA));
      if (saved && saved.date === today) {
        return {
          date: today,
          apiCallsToday: saved.apiCallsToday || 0,
          cacheHits: saved.cacheHits || 0,
          activeEngine: saved.activeEngine || 'YouTube API / Cascada',
          activeKeyLabel: saved.activeKeyLabel || 'Sin uso aún'
        };
      }
    } catch {}
    return {
      date: today,
      apiCallsToday: 0,
      cacheHits: 0,
      activeEngine: 'YouTube API / Cascada',
      activeKeyLabel: 'Sin uso aún'
    };
  });

  const [currentCollection, setCurrentCollection] = useState(null);
  const [crate, setCrate] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.CRATE)) || [];
    } catch {
      return [];
    }
  });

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
    localStorage.setItem(STORAGE_KEYS.CRATE, JSON.stringify(crate));
  }, [crate]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.QUOTA, JSON.stringify(quotaStats));
  }, [quotaStats]);

  // Subtle scroll-velocity tilt CSS variable (non-AI physical motion)
  useEffect(() => {
    let lastY = window.scrollY;
    let rafId = null;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const dy = window.scrollY - lastY;
        lastY = window.scrollY;
        const tilt = Math.max(-0.6, Math.min(0.6, dy * 0.015));
        document.documentElement.style.setProperty('--scroll-tilt', `${tilt.toFixed(2)}deg`);
        setTimeout(() => {
          document.documentElement.style.setProperty('--scroll-tilt', '0deg');
        }, 160);
        rafId = null;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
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

  const addPackageToCrate = useCallback(
    (pkg) => {
      setCrate((prev) => {
        const idx = prev.findIndex((p) => p.id === pkg.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = pkg;
          return copy;
        }
        return [...prev, pkg];
      });
      recordHistory({
        id: pkg.id,
        title: pkg.packageName,
        subtitle: `${pkg.tracks.length} pistas preparadas en bandeja`,
        cover: pkg.cover || '',
        trackCount: pkg.tracks.length,
        status: 'pending',
        payload: pkg
      });
      showToast(`"${pkg.packageName}" añadido a la bandeja (${pkg.tracks.length} pistas)`, 'success');
    },
    [recordHistory, showToast]
  );

  const removePackageFromCrate = useCallback((id) => {
    setCrate((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const clearCrate = useCallback(() => setCrate([]), []);
  const lockApp = useCallback(() => setIsUnlocked(false), []);

  const estimatedDailyQuota = Math.max(1, 1 + (config.extraYoutubeKeys?.length || 0)) * 98;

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
        quotaStats,
        estimatedDailyQuota,
        workerFetch,
        currentCollection,
        setCurrentCollection,
        crate,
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
