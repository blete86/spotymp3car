import React from 'react';
import {
  Disc3,
  PackageCheck,
  History,
  Settings,
  Lock,
  Cpu,
  Radio
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ThemeDropdown from './ThemeDropdown';

export default function SidebarNav({ activeTab, setActiveTab }) {
  const {
    jdOnline,
    refreshJDStatus,
    quotaStats,
    estimatedDailyQuota,
    totalConfiguredKeys,
    totalAllCratesTracks,
    crateState,
    setActiveViewCrateId,
    history,
    lockApp
  } = useApp();

  const pendingHistory = history.filter((h) => h.status === 'pending').length;

  const navItems = [
    { id: 'workspace', label: 'Descubrir & CDs', Icon: Disc3, badge: 0 },
    { id: 'crate', label: 'Mis Bandejas JD', Icon: PackageCheck, badge: totalAllCratesTracks },
    { id: 'history', label: 'Historial', Icon: History, badge: pendingHistory },
    { id: 'settings', label: 'Ajustes & APIs', Icon: Settings, badge: 0 }
  ];

  return (
    <aside
      className="w-full lg:w-64 lg:min-h-screen lg:sticky lg:top-0 shrink-0 flex flex-col justify-between p-5 border-b lg:border-b-0 lg:border-r z-30"
      style={{ borderColor: 'var(--border-color)', backgroundColor: 'color-mix(in srgb, var(--bg-primary) 82%, transparent)' }}
    >
      <div className="space-y-7">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => setActiveTab('workspace')}
          >
            <img src="./logo-icon.svg" alt="SonarSync" className="w-10 h-10" />
            <div>
              <span className="font-extrabold text-xl tracking-tight">
                Sonar<span style={{ color: 'var(--accent-primary)' }}>Sync</span>
              </span>
              <span className="block text-[10px] font-mono opacity-55">STREAM STUDIO v1.6</span>
            </div>
          </div>

          <button
            onClick={lockApp}
            title="Bloquear aplicación"
            className="p-2 rounded-full opacity-60 hover:opacity-100 lg:hidden"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>

        {/* Vertical Sliding Menu */}
        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 transition-all shrink-0 ${
                  active
                    ? 'theme-btn-primary shadow-lg'
                    : 'opacity-70 hover:opacity-100 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </div>
                {badge > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-black/25">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Crates Shortcut List (like Spotify/Melodies playlists sidebar!) */}
        <div className="hidden lg:block space-y-2 pt-2">
          <div className="px-2 text-[10px] font-mono uppercase tracking-widest opacity-50">
            Tus Bandejas ({crateState.crates.length})
          </div>
          <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
            {crateState.crates.map((c) => {
              const count = c.packages.reduce((s, p) => s + (p.tracks?.length || 0), 0);
              const isDef = c.id === crateState.defaultCrateId;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setActiveViewCrateId(c.id);
                    setActiveTab('crate');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs opacity-80 hover:opacity-100 hover:bg-white/5 transition text-left"
                >
                  <span className="truncate font-medium">
                    {isDef ? '★ ' : '• '}
                    {c.name}
                  </span>
                  <span className="text-[10px] font-mono opacity-60">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Telemetry + Theme Dropdown */}
      <div className="hidden lg:flex flex-col gap-3 pt-6">
        <ThemeDropdown compact />

        <div className="p-3.5 rounded-2xl theme-surface space-y-2 text-[11px] font-mono">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 opacity-75">
              <Cpu className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              API Hoy
            </span>
            <span>
              {quotaStats.apiCallsToday} / {totalConfiguredKeys > 0 ? `~${estimatedDailyQuota}` : 'Auto'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="opacity-70">Clave activa</span>
            <span style={{ color: 'var(--accent-secondary)' }}>{quotaStats.activeKeyLabel}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 opacity-75">
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              Caché KV
            </span>
            <span>{quotaStats.cacheHits} hits</span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-white/10">
            <button onClick={refreshJDStatus} className="flex items-center gap-1.5 hover:opacity-100">
              <span className={`w-2 h-2 rounded-full ${jdOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span>JDownloader {jdOnline ? 'ON' : 'OFF'}</span>
            </button>
            <button onClick={lockApp} title="Bloquear" className="opacity-65 hover:opacity-100">
              <Lock className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
