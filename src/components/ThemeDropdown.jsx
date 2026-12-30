import React, { useState, useRef, useEffect } from 'react';
import { Palette, ChevronDown, Check, Sun, Moon, Image as ImageIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEMES, WALLPAPERS, getThemeMeta, getWallpaperMeta } from '../utils/themes';

export default function ThemeDropdown({ sidebarMode = false, compact = false }) {
  const { theme, setTheme, mode, setMode, wallpaper, setWallpaper } = useApp();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('themes'); // 'themes' | 'wallpapers'
  const ref = useRef(null);

  const current = getThemeMeta(theme);
  const currentWall = getWallpaperMeta(wallpaper);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const groups = ['Nuevos Diseños Fluidos', 'Clásicos v1.3'];

  // Smart positioning: in Sidebar (bottom-left), open UPWARDS (`bottom-full mb-2`) and LEFT-aligned (`left-0`)
  // so it never overflows the left viewport edge or gets cut off at the bottom!
  const popoverPosition = sidebarMode
    ? 'left-0 bottom-full mb-2 origin-bottom-left w-[248px]'
    : 'right-0 top-full mt-2 origin-top-right w-72 sm:w-80';

  return (
    <div className={`flex items-center gap-1.5 ${sidebarMode ? 'w-full justify-between' : ''}`} ref={ref}>
      <div className={`relative ${sidebarMode ? 'flex-1 min-w-0' : ''}`}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold theme-surface hover:opacity-95 transition ${
            sidebarMode ? 'w-full' : ''
          }`}
          title="Cambiar diseño visual y fondo atmosférico"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: current.badge }}
            />
            {!sidebarMode && <Palette className="w-3.5 h-3.5 opacity-70 hidden sm:inline shrink-0" />}
            <span className="truncate">{current.name}</span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 opacity-65 shrink-0 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div className={`absolute rounded-2xl p-2.5 z-50 theme-dropdown animate-menu-origin ${popoverPosition}`}>
            {/* Switch between Themes & 10 Wallpapers */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl theme-surface mb-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setTab('themes')}
                className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition ${
                  tab === 'themes' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Palette className="w-3 h-3" /> Temas (6)
              </button>
              <button
                type="button"
                onClick={() => setTab('wallpapers')}
                className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition ${
                  tab === 'wallpapers' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <ImageIcon className="w-3 h-3" /> Fondos (10)
              </button>
            </div>

            {tab === 'themes' ? (
              <div className="max-h-72 overflow-y-auto pr-0.5 space-y-1.5">
                {groups.map((grp) => (
                  <div key={grp}>
                    <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider opacity-55">
                      {grp}
                    </div>
                    {THEMES.filter((t) => t.group === grp).map((t) => {
                      const active = t.id === theme;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setTheme(t.id);
                            setOpen(false);
                          }}
                          className={`w-full flex items-start gap-2 px-2.5 py-2 rounded-xl text-left transition ${
                            active ? 'theme-elevated' : 'hover:bg-white/5'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                            style={{ backgroundColor: t.badge }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold truncate">{t.name}</span>
                              {active && (
                                <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                              )}
                            </div>
                            <p className="text-[10px] opacity-65 leading-snug mt-0.5 line-clamp-2">
                              {t.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto pr-0.5 space-y-1">
                <div className="px-2 py-0.5 text-[10px] font-mono opacity-60">
                  Actual: {currentWall.name}
                </div>
                {WALLPAPERS.map((w) => {
                  const active = w.id === wallpaper;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setWallpaper(w.id);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left transition ${
                        active ? 'theme-elevated' : 'hover:bg-white/5'
                      }`}
                    >
                      {w.url ? (
                        <img
                          src={w.url}
                          alt={w.name}
                          className="w-9 h-7 rounded-lg object-cover shrink-0 border border-white/10"
                        />
                      ) : (
                        <div
                          className="w-9 h-7 rounded-lg shrink-0 border border-white/10"
                          style={{ background: w.previewColor }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold truncate">{w.name}</p>
                        <p className="text-[10px] opacity-60 truncate">{w.subtitle}</p>
                      </div>
                      {active && (
                        <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Contained Elastic Dark / Light Switch (Never overflows sidebar border!) */}
      <button
        type="button"
        onClick={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
        title={`Modo ${mode === 'dark' ? 'Oscuro' : 'Claro'} (clic para cambiar)`}
        className="relative w-12 h-7 rounded-full theme-surface p-0.5 flex items-center transition-colors cursor-pointer shrink-0 overflow-hidden"
      >
        <div
          key={mode}
          className={`w-6 h-6 rounded-full flex items-center justify-center shadow-md animate-elastic transition-transform duration-300 ${
            mode === 'light' ? 'translate-x-5' : 'translate-x-0'
          }`}
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-on-primary)'
          }}
        >
          {mode === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </div>
      </button>
    </div>
  );
}
