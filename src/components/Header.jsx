import React from 'react';
import {
  Disc3,
  ListMusic,
  PackageCheck,
  CarFront,
  History,
  Settings,
  Lock,
  Radio,
  Cpu,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getThemeMeta } from '../utils/themes';
import ThemeDropdown from './ThemeDropdown';
import AppLogo from './AppLogo';

export default function Header({ activeTab, onNavigate }) {
  const {
    theme,
    jdOnline,
    refreshJDStatus,
    quotaStats,
    estimatedDailyQuota,
    totalConfiguredKeys,
    totalAllCratesTracks,
    totalAllMyListsTracks,
    syncStatus,
    lastSyncedAt,
    syncNow,
    history,
    lockApp
  } = useApp();

  const meta = getThemeMeta(theme);
  const pendingHistory = history.filter((h) => h.status === 'pending').length;

  const isPoster = meta.layout === 'poster';
  const isFloating = meta.layout === 'floating';

  const navItems = [
    { id: 'workspace', label: 'Buscador', Icon: Disc3, badge: 0 },
    { id: 'mylists', label: 'Mis Listas', Icon: ListMusic, badge: totalAllMyListsTracks },
    { id: 'crate', label: 'Bandejas JD', Icon: PackageCheck, badge: totalAllCratesTracks },
    { id: 'caraudio', label: 'CarAudio USB', Icon: CarFront, badge: 0 },
    { id: 'history', label: 'Historial', Icon: History, badge: pendingHistory },
    { id: 'settings', label: 'Ajustes', Icon: Settings, badge: 0 }
  ];

  const syncTimeLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : 'Auto';

  return (
    <header
      className={`sticky top-0 z-30 transition-all ${
        isFloating
          ? 'pt-3 px-4 sm:px-6'
          : isPoster
          ? 'border-b backdrop-blur-md'
          : 'backdrop-blur-xl border-b'
      }`}
      style={{
        backgroundColor: isFloating
          ? 'transparent'
          : isPoster
          ? 'color-mix(in srgb, var(--bg-primary) 78%, transparent)'
          : 'var(--bg-card)',
        borderColor: 'var(--border-color)'
      }}
    >
      <div
        className={`max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5 ${
          isFloating
            ? 'px-4 sm:px-5 py-2.5 rounded-3xl sm:rounded-full backdrop-blur-2xl border shadow-xl'
            : 'px-4 sm:px-6 py-3'
        }`}
        style={
          isFloating
            ? {
                backgroundColor: 'color-mix(in srgb, var(--bg-primary) 82%, transparent)',
                borderColor: 'var(--border-color)'
              }
            : undefined
        }
      >
        {/* Brand */}
        <div
          className="flex items-center gap-2.5 cursor-pointer shrink-0"
          onClick={() => onNavigate('workspace')}
        >
          <AppLogo className="w-9 h-9" />
          <div className="flex items-center gap-2">
            <span className={`font-extrabold tracking-tight ${isPoster ? 'text-2xl font-heading uppercase' : 'text-lg'}`}>
              Sonar<span className="accent-gradient-text" style={{ color: 'var(--accent-primary)' }}>Sync</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full theme-surface opacity-75">
              v1.9
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className={`flex flex-wrap items-center gap-1 ${isPoster ? '' : 'p-1 rounded-full theme-surface'}`}>
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onNavigate(id)}
                className={`px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-all ${
                  isPoster
                    ? active
                      ? 'border-b-2 pb-2'
                      : 'opacity-75 hover:opacity-100 pb-2'
                    : active
                    ? 'theme-btn-primary animate-elastic'
                    : 'rounded-full opacity-80 hover:opacity-100'
                }`}
                style={
                  isPoster && active
                    ? { borderColor: 'var(--accent-primary)', color: 'var(--accent-primary)' }
                    : undefined
                }
              >
                <Icon
                  className="w-3.5 h-3.5 shrink-0"
                  style={!active ? { color: 'var(--accent-primary)' } : undefined}
                />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-mono rounded-full bg-black/25">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Sync + Telemetry + Theme/Wallpaper Dropdown */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => syncNow({ silent: false })}
            disabled={syncStatus === 'syncing'}
            title={`Sincronización automática activa (Última: ${syncTimeLabel}). Clic para sincronizar ahora.`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono font-bold theme-surface hover:scale-105 transition"
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            )}
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            onClick={refreshJDStatus}
            title="Estado local de JDownloader (127.0.0.1:9666)"
            className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono theme-surface"
          >
            <span className={`w-2 h-2 rounded-full ${jdOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>{jdOnline ? 'JD ON' : 'JD OFF'}</span>
          </button>

          <div
            className="hidden 2xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono theme-surface"
            title={`Motor: ${quotaStats.activeEngine} | Clave activa: ${quotaStats.activeKeyLabel}`}
          >
            <Cpu className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>
              API {quotaStats.apiCallsToday}/{totalConfiguredKeys > 0 ? `~${estimatedDailyQuota}` : 'Auto'}
            </span>
            <span className="opacity-40">·</span>
            <span>KV {quotaStats.cacheHits}</span>
          </div>

          <ThemeDropdown />

          <button
            onClick={lockApp}
            title="Bloquear aplicación"
            className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
