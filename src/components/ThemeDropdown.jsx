import React, { useState, useRef, useEffect } from 'react';
import {
  Palette,
  ChevronDown,
  Check,
  Sun,
  Moon,
  Image as ImageIcon,
  Droplets,
  RotateCcw,
  Upload
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEMES, COLOR_PRESETS, getThemeMeta } from '../utils/themes';

export default function ThemeDropdown({ sidebarMode = false }) {
  const {
    theme,
    setTheme,
    mode,
    setMode,
    wallpaper,
    setWallpaper,
    allWallpapers,
    resolveWallpaperObj,
    addCustomWallpaperFromFile,
    themeColorsMap,
    updateCurrentThemeColors,
    resetCurrentThemeColors,
    showToast
  } = useApp();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('themes');
  const [dragWall, setDragWall] = useState(false);
  const ref = useRef(null);
  const fileRef = useRef(null);

  const current = getThemeMeta(theme);
  const currentWall = resolveWallpaperObj(wallpaper);
  const activeColorCfg = themeColorsMap[theme] || { presetId: 'default', useGradient: false };

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleUploadWall = async (file) => {
    if (!file) return;
    try {
      await addCustomWallpaperFromFile(file);
      showToast(`Fondo propio aplicado al tema ${current.name}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const groups = ['Nuevos Diseños Fluidos', 'Clásicos v1.3'];

  const popoverPosition = sidebarMode
    ? 'left-0 bottom-full mb-2 origin-bottom-left w-[256px]'
    : 'right-0 top-full mt-2 origin-top-right w-80';

  return (
    <div className={`flex items-center gap-1.5 ${sidebarMode ? 'w-full justify-between' : ''}`} ref={ref}>
      <div className={`relative ${sidebarMode ? 'flex-1 min-w-0' : ''}`}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={`flex items-center justify-between gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold theme-surface hover:opacity-95 transition ${
            sidebarMode ? 'w-full' : ''
          }`}
          title="Cambiar tema, colores/degradados y fondo independiente de este tema"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 accent-gradient-bg"
              style={{ backgroundColor: 'var(--accent-primary)' }}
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
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl theme-surface mb-2 text-[10px] font-bold">
              <button
                type="button"
                title="Elegir entre los 6 diseños de interfaz"
                onClick={() => setTab('themes')}
                className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition ${
                  tab === 'themes' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Palette className="w-3 h-3" /> Temas
              </button>
              <button
                type="button"
                title="Personalizar colores sólidos o degradados del tema actual"
                onClick={() => setTab('colors')}
                className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition ${
                  tab === 'colors' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Droplets className="w-3 h-3" /> Colores
              </button>
              <button
                type="button"
                title="Elegir o subir imagen de fondo para este tema"
                onClick={() => setTab('wallpapers')}
                className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition ${
                  tab === 'wallpapers' ? 'theme-btn-primary' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <ImageIcon className="w-3 h-3" /> Fondos
              </button>
            </div>

            {tab === 'themes' && (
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
                          title={`Aplicar el diseño ${t.name}`}
                          onClick={() => setTheme(t.id)}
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
            )}

            {tab === 'colors' && (
              <div className="max-h-72 overflow-y-auto pr-0.5 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-mono opacity-65">
                    Paleta de: <strong>{current.name}</strong>
                  </span>
                  {activeColorCfg.presetId && activeColorCfg.presetId !== 'default' && (
                    <button
                      type="button"
                      title="Restaurar los colores originales predeterminados de este tema"
                      onClick={resetCurrentThemeColors}
                      className="text-[10px] flex items-center gap-1 opacity-75 hover:opacity-100"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  {COLOR_PRESETS.map((p) => {
                    const isSelected = (activeColorCfg.presetId || 'default') === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        title={`Aplicar paleta: ${p.name}`}
                        onClick={() => updateCurrentThemeColors({ presetId: p.id })}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition ${
                          isSelected ? 'theme-elevated' : 'hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-5 h-5 rounded-full shrink-0 border border-white/20 shadow"
                            style={{ background: p.preview }}
                          />
                          <span className="text-[11px] font-semibold truncate">{p.name}</span>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="p-2.5 rounded-xl theme-surface space-y-2 text-[11px]">
                  <div className="font-bold opacity-80">Color / Degradado a medida</div>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 flex-1">
                      <input
                        type="color"
                        value={activeColorCfg.customPrimary || current.defaultPrimary || '#FF1E8A'}
                        onChange={(e) =>
                          updateCurrentThemeColors({
                            presetId: 'custom',
                            customPrimary: e.target.value,
                            customSecondary:
                              activeColorCfg.customSecondary || current.defaultSecondary || '#00E5FF'
                          })
                        }
                        className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-[10px] opacity-75">Color 1</span>
                    </label>
                    <label className="flex items-center gap-1.5 flex-1">
                      <input
                        type="color"
                        value={activeColorCfg.customSecondary || current.defaultSecondary || '#00E5FF'}
                        onChange={(e) =>
                          updateCurrentThemeColors({
                            presetId: 'custom',
                            customPrimary:
                              activeColorCfg.customPrimary || current.defaultPrimary || '#FF1E8A',
                            customSecondary: e.target.value,
                            useGradient: true
                          })
                        }
                        className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-[10px] opacity-75">Color 2</span>
                    </label>
                  </div>
                  <label className="flex items-center gap-1.5 text-[10px] cursor-pointer opacity-85">
                    <input
                      type="checkbox"
                      checked={Boolean(activeColorCfg.useGradient)}
                      onChange={(e) =>
                        updateCurrentThemeColors({
                          presetId: 'custom',
                          customPrimary:
                            activeColorCfg.customPrimary || current.defaultPrimary || '#FF1E8A',
                          customSecondary:
                            activeColorCfg.customSecondary || current.defaultSecondary || '#00E5FF',
                          useGradient: e.target.checked
                        })
                      }
                    />
                    <span>Mezclar ambos en degradado</span>
                  </label>
                </div>
              </div>
            )}

            {tab === 'wallpapers' && (
              <div className="max-h-72 overflow-y-auto pr-0.5 space-y-1.5">
                <div className="px-1.5 text-[10px] font-mono opacity-65 truncate">
                  Fondo en <strong>{current.name}</strong>: {currentWall.name}
                </div>

                {/* Mini Drag & Drop Uploader right inside dropdown */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragWall(true);
                  }}
                  onDragLeave={() => setDragWall(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragWall(false);
                    const f = e.dataTransfer?.files?.[0];
                    if (f) handleUploadWall(f);
                  }}
                  onClick={() => fileRef.current?.click()}
                  className={`p-2 rounded-xl border border-dashed text-center cursor-pointer transition text-[10px] flex items-center justify-center gap-1.5 ${
                    dragWall ? 'theme-elevated scale-[1.01]' : 'theme-surface hover:opacity-95'
                  }`}
                  style={{ borderColor: dragWall ? 'var(--accent-primary)' : 'var(--border-color)' }}
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <span className="font-bold">Arrastra o sube tu propia foto</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadWall(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>

                {allWallpapers.map((w) => {
                  const active = w.id === wallpaper;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      title={`Aplicar fondo: ${w.name}`}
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
                          className="w-11 h-7 rounded-lg object-cover shrink-0 border border-white/15"
                        />
                      ) : (
                        <div
                          className="w-11 h-7 rounded-lg shrink-0 border border-white/15"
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

      <button
        type="button"
        onClick={() => setMode((m) => (m === 'dark' ? 'light' : 'dark'))}
        title={`Modo ${mode === 'dark' ? 'Oscuro' : 'Claro'} (clic para cambiar)`}
        className="relative w-12 h-7 rounded-full theme-surface p-0.5 flex items-center transition-colors cursor-pointer shrink-0 overflow-hidden"
      >
        <div
          key={mode}
          className={`w-6 h-6 rounded-full flex items-center justify-center shadow-md animate-elastic transition-transform duration-300 accent-gradient-bg ${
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
