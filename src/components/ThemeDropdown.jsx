import React, { useState, useRef, useEffect } from 'react';
import { Palette, ChevronDown, Check, Sun, Moon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEMES, getThemeMeta } from '../utils/themes';

export default function ThemeDropdown({ compact = false }) {
  const { theme, setTheme, mode, setMode } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const current = getThemeMeta(theme);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const groups = ['Nuevos Diseños Fluidos', 'Clásicos v1.3'];

  return (
    <div className="flex items-center gap-2" ref={ref}>
      {/* Dropdown Menu from Button */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-95 transition"
          title="Seleccionar tema y arquitectura visual"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: current.badge }}
          />
          <Palette className="w-3.5 h-3.5 opacity-70 hidden sm:inline" />
          <span className={compact ? 'truncate max-w-[110px]' : ''}>{current.name}</span>
          <ChevronDown className={`w-3.5 h-3.5 opacity-65 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-72 rounded-2xl p-2 z-50 theme-dropdown animate-menu-origin">
            {groups.map((grp) => (
              <div key={grp} className="mb-1.5 last:mb-0">
                <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider opacity-55">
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
                      className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition ${
                        active ? 'theme-elevated' : 'hover:bg-white/5'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full mt-1 shrink-0"
                        style={{ backgroundColor: t.badge }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{t.name}</span>
                          {active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />}
                        </div>
                        <p className="text-[10px] opacity-65 leading-snug mt-0.5">{t.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Elastic Dark / Light Switch */}
      <button
        type="button"
        onClick={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
        title={`Modo actual: ${mode === 'dark' ? 'Oscuro' : 'Claro'} (clic para alternar)`}
        className="relative w-14 h-8 rounded-full theme-surface p-1 flex items-center transition-colors cursor-pointer shrink-0"
      >
        <div
          key={mode}
          className={`w-6 h-6 rounded-full flex items-center justify-center shadow-md animate-elastic transition-transform duration-300 ${
            mode === 'light' ? 'translate-x-6' : 'translate-x-0'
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
