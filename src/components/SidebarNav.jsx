import React from 'react';
import {
  Disc3,
  PackageCheck,
  ListMusic,
  CarFront,
  History,
  Settings,
  Lock,
  Cpu,
  Radio,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ThemeDropdown from './ThemeDropdown';
import AppLogo from './AppLogo';

export default function SidebarNav({ activeTab, onNavigate }) {
  const {
    mode,
    wallpaper,
    resolveWallpaperObj,
    sidebarGlass,
    jdOnline,
    refreshJDStatus,
    quotaStats,
    estimatedDailyQuota,
    totalConfiguredKeys,
    totalAllCratesTracks,
    totalAllMyListsTracks,
    crateState,
    setActiveViewCrateId,
    myListsState,
    setActiveMyListId,
    playerQueue,
    playerIndex,
    syncStatus,
    lastSyncedAt,
    syncNow,
    history,
    lockApp
  } = useApp();

  const pendingHistory = history.filter((h) => h.status === 'pending').length;
  const hasActivePlayer = playerIndex >= 0 && playerIndex < playerQueue.length;
  const activeWall = resolveWallpaperObj(wallpaper);
  const hasWall = Boolean(activeWall?.url);

  const navItems = [
    { id: 'workspace', label: 'Descubrir & CDs', Icon: Disc3, badge: 0 },
    { id: 'mylists', label: 'Mis Listas', Icon: ListMusic, badge: totalAllMyListsTracks },
    { id: 'crate', label: 'Bandejas JD', Icon: PackageCheck, badge: totalAllCratesTracks },
    { id: 'caraudio', label: 'CarAudio USB', Icon: CarFront, badge: 0 },
    { id: 'history', label: 'Historial', Icon: History, badge: pendingHistory },
    { id: 'settings', label: 'Ajustes & APIs', Icon: Settings, badge: 0 }
  ];

  // Sidebar background calculation:
  // If `sidebarGlass.showWallpaper` is enabled AND a wallpaper is active -> let wallpaper shine through with heavy blur (38px) & user-controlled opacity!
  // Otherwise -> solid opaque theme background (no background image showing through).
  const opacityPct = Math.min(98, Math.max(15, Number(sidebarGlass?.opacity ?? 74)));
  const sidebarBgStyle =
    sidebarGlass?.showWallpaper && hasWall
      ? {
          borderColor: 'var(--border-color)',
          backgroundColor:
            mode === 'light'
              ? `rgba(248, 246, 253, ${(opacityPct / 100).toFixed(2)})`
              : `rgba(11, 9, 20, ${(opacityPct / 100).toFixed(2)})`,
          backdropFilter: 'blur(38px) saturate(135%)',
          WebkitBackdropFilter: 'blur(38px) saturate(135%)'
        }
      : {
          borderColor: 'var(--border-color)',
          backgroundColor: 'var(--bg-primary)'
        };

  const syncTimeLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : 'Auto';

  return (
    <aside
      className={`w-full lg:w-64 ${
        hasActivePlayer ? 'lg:h-[calc(100vh-5.4rem)]' : 'lg:h-screen'
      } lg:sticky lg:top-0 shrink-0 flex flex-col justify-between p-4 border-b lg:border-b-0 lg:border-r z-30 transition-all duration-300`}
      style={sidebarBgStyle}
    >
      {/* Top Scrollable Navigation & Quick Lists */}
      <div className="flex flex-col min-h-0 flex-1 overflow-y-auto pr-0.5 space-y-5">
        {/* Brand + Quick Sync Button */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
            onClick={() => onNavigate('workspace')}
          >
            <AppLogo className="w-9 h-9 shrink-0" />
            <div className="min-w-0">
              <span className="font-extrabold text-lg tracking-tight block leading-none">
                Sonar<span className="accent-gradient-text" style={{ color: 'var(--accent-primary)' }}>Sync</span>
              </span>
              <span className="block text-[10px] font-mono opacity-55 mt-0.5">STUDIO v1.9</span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => syncNow({ silent: false })}
              disabled={syncStatus === 'syncing'}
              title={`Sincronización automática activa (Última: ${syncTimeLabel}). Clic para sincronizar ahora.`}
              className="px-2.5 py-1.5 rounded-full text-[10px] font-mono font-bold theme-surface flex items-center gap-1 hover:scale-105 transition"
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              )}
              <span>Sync</span>
            </button>

            <button
              onClick={lockApp}
              title="Bloquear aplicación"
              className="p-2 rounded-full opacity-60 hover:opacity-100 lg:hidden"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Menu — ALL 6 ICONS COLORED WITH THEME ACCENT! */}
        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0 shrink-0">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onNavigate(id)}
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 transition-all shrink-0 ${
                  active
                    ? 'theme-btn-primary shadow-md'
                    : 'opacity-85 hover:opacity-100 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className="w-4 h-4 shrink-0 transition-transform"
                    style={!active ? { color: 'var(--accent-primary)' } : undefined}
                  />
                  <span className="truncate">{label}</span>
                </div>
                {badge > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-full bg-black/25 shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Shortcuts: Mis Listas + Bandejas JD */}
        <div className="hidden lg:block space-y-3.5 pt-1">
          <div>
            <div
              className="px-2 text-[11px] font-mono font-extrabold uppercase tracking-wider mb-1 flex items-center gap-1.5"
              style={{ color: 'var(--accent-primary)' }}
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>Mis Listas ({myListsState.lists.length})</span>
            </div>
            <div className="space-y-0.5">
              {myListsState.lists.slice(0, 4).map((l) => (
                <button
                  key={l.id}
                  onClick={() => {
                    setActiveMyListId(l.id);
                    onNavigate('mylists');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs opacity-85 hover:opacity-100 hover:bg-white/5 transition text-left"
                >
                  <span className="truncate font-medium">
                    <span style={{ color: 'var(--accent-primary)' }}>
                      {l.id === myListsState.defaultListId ? '♫ ' : '• '}
                    </span>
                    {l.name}
                  </span>
                  <span className="text-[10px] font-mono opacity-65 shrink-0 ml-1">
                    {l.tracks.length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div
              className="px-2 text-[11px] font-mono font-extrabold uppercase tracking-wider mb-1 flex items-center gap-1.5"
              style={{ color: 'var(--accent-primary)' }}
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>Bandejas JD ({crateState.crates.length})</span>
            </div>
            <div className="space-y-0.5">
              {crateState.crates.slice(0, 4).map((c) => {
                const count = c.packages.reduce((s, p) => s + (p.tracks?.length || 0), 0);
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setActiveViewCrateId(c.id);
                      onNavigate('crate');
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs opacity-85 hover:opacity-100 hover:bg-white/5 transition text-left"
                  >
                    <span className="truncate font-medium">
                      <span style={{ color: 'var(--accent-primary)' }}>
                        {c.id === crateState.defaultCrateId ? '★ ' : '• '}
                      </span>
                      {c.name}
                    </span>
                    <span className="text-[10px] font-mono opacity-65 shrink-0 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* PINNED ALWAYS-VISIBLE BOTTOM TELEMETRY + THEME DROPDOWN */}
      <div className="hidden lg:flex flex-col gap-2.5 pt-3 border-t shrink-0" style={{ borderColor: 'var(--border-color)' }}>
        <ThemeDropdown sidebarMode />

        <div className="p-3 rounded-2xl theme-surface space-y-1.5 text-[11px] font-mono">
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 opacity-75 truncate">
              <Cpu className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              API Hoy
            </span>
            <span className="shrink-0">
              {quotaStats.apiCallsToday} / {totalConfiguredKeys > 0 ? `~${estimatedDailyQuota}` : 'Auto'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="opacity-70">Clave activa</span>
            <span className="truncate" style={{ color: 'var(--accent-secondary)' }}>
              {quotaStats.activeKeyLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1.5 opacity-75">
              <Radio className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              Caché KV
            </span>
            <span>{quotaStats.cacheHits} hits</span>
          </div>
          <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
            <button onClick={refreshJDStatus} className="flex items-center gap-1.5 hover:opacity-100">
              <span className={`w-2 h-2 rounded-full ${jdOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span>JDownloader {jdOnline ? 'ON' : 'OFF'}</span>
            </button>
            <button onClick={lockApp} title="Bloquear aplicación" className="opacity-65 hover:opacity-100">
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
