import React from 'react';
import {
  Disc3,
  History,
  Settings,
  PackageCheck,
  Lock,
  Radio,
  Cpu,
  Sun,
  Moon
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEMES } from '../utils/themes';

export default function Header({ activeTab, setActiveTab }) {
  const {
    theme,
    setTheme,
    mode,
    setMode,
    jdOnline,
    refreshJDStatus,
    quotaStats,
    estimatedDailyQuota,
    crate,
    history,
    lockApp
  } = useApp();

  const totalCrateTracks = crate.reduce((acc, p) => acc + (p.tracks?.length || 0), 0);
  const pendingHistory = history.filter((h) => h.status === 'pending').length;

  return (
    <header
      className="sticky top-0 z-30 backdrop-blur-xl border-b transition-colors"
      style={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('workspace')}>
          <img src="./logo-icon.svg" alt="SonarSync" className="w-9 h-9 animate-elastic" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight">
                Sonar<span style={{ color: 'var(--accent-primary)' }}>Sync</span>
              </span>
              <span className="text-[10px] font-mono opacity-65">v1.4</span>
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1 p-1 rounded-full theme-surface">
          {[
            { id: 'workspace', label: 'Buscador', Icon: Disc3, badge: 0 },
            { id: 'crate', label: 'Bandeja', Icon: PackageCheck, badge: totalCrateTracks },
            { id: 'history', label: 'Historial', Icon: History, badge: pendingHistory },
            { id: 'settings', label: 'Ajustes', Icon: Settings, badge: 0 }
          ].map(({ id, label, Icon, badge }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === id ? 'theme-btn-primary animate-elastic' : 'opacity-70 hover:opacity-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {badge > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] font-mono rounded-full bg-black/20">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={refreshJDStatus}
            title="Comprobar JDownloader local (127.0.0.1:9666)"
            className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono theme-surface"
          >
            <span className={`w-2 h-2 rounded-full ${jdOnline ? 'bg-emerald-400' : 'bg-amber-400/70'}`} />
            <span>{jdOnline ? 'JD ON' : 'JD OFF'}</span>
          </button>

          <div
            className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-mono theme-surface"
            title={`Motor: ${quotaStats.activeEngine} | Clave: ${quotaStats.activeKeyLabel} | Estimación ~98 búsquedas/día por proyecto (10.000 uds)`}
          >
            <Cpu className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>
              API {quotaStats.apiCallsToday}/~{estimatedDailyQuota}
            </span>
            <span className="opacity-40">·</span>
            <span className="opacity-80">{quotaStats.activeKeyLabel}</span>
            <span className="opacity-40">·</span>
            <Radio className="w-3.5 h-3.5 text-sky-400" />
            <span>KV {quotaStats.cacheHits} hits</span>
          </div>

          <div className="flex items-center gap-1 px-2 py-1 rounded-full theme-surface">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                title={`${t.name} — ${t.description}`}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 transition ${
                  theme === t.id ? 'theme-elevated ring-1' : 'opacity-60 hover:opacity-100'
                }`}
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.badge }} />
                <span className="hidden sm:inline">{t.name.split(' ')[1]}</span>
              </button>
            ))}
          </div>

          <button
            onClick={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
            title={`Cambiar a modo ${mode === 'dark' ? 'Claro' : 'Oscuro'}`}
            className="p-2 rounded-full theme-surface animate-elastic"
          >
            {mode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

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
