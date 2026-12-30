import React from 'react';
import {
  Disc3,
  History,
  Settings,
  PackageCheck,
  Palette,
  Lock,
  Radio,
  Cpu
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEMES } from '../utils/themes';

export default function Header({ activeTab, setActiveTab }) {
  const {
    theme,
    setTheme,
    jdOnline,
    refreshJDStatus,
    quotaStats,
    crate,
    history,
    lockApp
  } = useApp();

  const totalCrateTracks = crate.reduce((acc, p) => acc + (p.tracks?.length || 0), 0);
  const pendingHistory = history.filter((h) => h.status === 'pending').length;

  return (
    <header className="sticky top-0 z-30 backdrop-blur-xl border-b transition-colors"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('workspace')}>
          <img src="./logo-icon.svg" alt="SonarSync" className="w-10 h-10" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight">
                Sonar<span style={{ color: 'var(--accent-primary)' }}>Sync</span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full theme-elevated opacity-80">
                v1.0 PWA
              </span>
            </div>
            <p className="text-[11px] hidden sm:block" style={{ color: 'var(--text-secondary)' }}>
              Audio Dispatch &amp; JDownloader Sync
            </p>
          </div>
        </div>

        {/* Navigation Pills */}
        <nav className="flex items-center gap-1.5 p-1 rounded-2xl theme-surface">
          <button
            onClick={() => setActiveTab('workspace')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'workspace' ? 'theme-btn-primary shadow' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <Disc3 className="w-4 h-4" />
            <span>Buscador &amp; CD</span>
          </button>

          <button
            onClick={() => setActiveTab('crate')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'crate' ? 'theme-btn-primary shadow' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>Bandeja JD</span>
            {totalCrateTracks > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-full bg-black/25">
                {totalCrateTracks}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'history' ? 'theme-btn-primary shadow' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Historial</span>
            {pendingHistory > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-full bg-amber-500/20 text-amber-400">
                {pendingHistory}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'settings' ? 'theme-btn-primary shadow' : 'opacity-75 hover:opacity-100'
            }`}
            title="Ajustes y Motores"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden md:inline">Ajustes</span>
          </button>
        </nav>

        {/* Right Telemetry + Theme Switcher */}
        <div className="flex items-center gap-2">
          {/* JDownloader Local Indicator */}
          <button
            onClick={refreshJDStatus}
            title="Haz clic para comprobar conexión local con JDownloader (127.0.0.1:9666)"
            className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs theme-surface hover:opacity-90 transition"
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                jdOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400/70'
              }`}
            />
            <span className="font-mono text-[11px]">
              JD: {jdOnline ? 'Conectado' : 'Offline / Remoto'}
            </span>
          </button>

          {/* Engine & Quota Mini Pill */}
          <div
            className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-mono theme-surface"
            title={`Motor activo: ${quotaStats.activeEngine} | Caché KV hits: ${quotaStats.cacheHits}`}
          >
            <Cpu className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>API: {quotaStats.apiCallsToday}</span>
            <span className="opacity-40">|</span>
            <Radio className="w-3.5 h-3.5 text-sky-400" />
            <span>KV: {quotaStats.cacheHits}</span>
          </div>

          {/* 3-Theme Selector */}
          <div className="flex items-center gap-1 p-1 rounded-xl theme-surface" title="Cambiar diseño visual">
            <Palette className="w-3.5 h-3.5 ml-1.5 mr-0.5 opacity-60" />
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                title={`${t.name} — ${t.description}`}
                className={`w-6 h-6 rounded-lg flex items-center justify-center transition-transform ${
                  theme === t.id ? 'scale-110 ring-2' : 'opacity-60 hover:opacity-100'
                }`}
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/20"
                  style={{ backgroundColor: t.badge }}
                />
              </button>
            ))}
          </div>

          <button
            onClick={lockApp}
            title="Bloquear aplicación"
            className="p-2 rounded-xl theme-surface opacity-75 hover:opacity-100 transition"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
