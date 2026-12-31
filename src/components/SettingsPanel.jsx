import React, { useState, useRef } from 'react';
import {
  Settings,
  Key,
  Server,
  Radio,
  Save,
  Plus,
  Trash2,
  RefreshCw,
  Cloud,
  Image as ImageIcon,
  Check,
  Database,
  ShieldCheck,
  Download,
  Upload,
  Sparkles,
  Droplets,
  RotateCcw,
  CheckCircle2,
  PanelLeft
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COLOR_PRESETS, getThemeMeta } from '../utils/themes';
import ThemeDropdown from './ThemeDropdown';

function formatBytesHuman(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function SettingsPanel() {
  const {
    theme,
    wallpaper,
    setWallpaper,
    allWallpapers,
    addCustomWallpaperFromFile,
    removeCustomWallpaper,
    wallpaperDim,
    setWallpaperDim,
    sidebarGlass,
    setSidebarGlass,
    themeColorsMap,
    updateCurrentThemeColors,
    resetCurrentThemeColors,
    config,
    setConfig,
    jdOnline,
    refreshJDStatus,
    workerKeyInfo,
    totalConfiguredKeys,
    estimatedDailyQuota,
    quotaStats,
    verifyUnlock,
    syncStatus,
    lastSyncedAt,
    syncNow,
    storageInfo,
    refreshStorageTelemetry,
    enablePersistentStorage,
    cleanTemporaryData,
    exportFullBackupJson,
    importFullBackupJson,
    askConfirm,
    showToast
  } = useApp();

  const [newYtKey, setNewYtKey] = useState('');
  const [newPiped, setNewPiped] = useState('');
  const [workerInput, setWorkerInput] = useState(config.workerUrl);
  const [wallDragOver, setWallDragOver] = useState(false);
  const wallFileInputRef = useRef(null);

  const currentMeta = getThemeMeta(theme);
  const activeColorCfg = themeColorsMap[theme] || { presetId: 'default', useGradient: false };

  // Exact 0..100% visual fill calculations for range sliders (fixes 25% offset bug!)
  const dimMin = 0;
  const dimMax = 92;
  const dimFillPct = Math.max(0, Math.min(100, ((wallpaperDim - dimMin) / (dimMax - dimMin)) * 100));

  const sbMin = 15;
  const sbMax = 96;
  const sbOpacity = Number(sidebarGlass?.opacity ?? 74);
  const sbFillPct = Math.max(0, Math.min(100, ((sbOpacity - sbMin) / (sbMax - sbMin)) * 100));

  const handleUploadCustomImage = async (file) => {
    if (!file) return;
    try {
      const created = await addCustomWallpaperFromFile(file);
      showToast(`Imagen "${created.name}" guardada y aplicada al tema ${currentMeta.name}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddYtKey = () => {
    const k = newYtKey.trim();
    if (!k) return;
    if ((config.extraYoutubeKeys || []).includes(k)) {
      showToast('Esa clave ya está en tu lista local.', 'info');
      return;
    }
    setConfig((prev) => ({
      ...prev,
      extraYoutubeKeys: [...(prev.extraYoutubeKeys || []), k]
    }));
    setNewYtKey('');
    showToast('Clave extra local añadida al pool de rotación', 'success');
  };

  const handleAddPiped = () => {
    const url = newPiped.trim().replace(/\/+$/, '');
    if (!url) return;
    setConfig((prev) => ({
      ...prev,
      pipedInstances: [...(prev.pipedInstances || []), url]
    }));
    setNewPiped('');
    showToast('Instancia Piped añadida al respaldo', 'success');
  };

  const handleSaveWorker = async () => {
    const clean = workerInput.trim().replace(/\/+$/, '');
    setConfig((prev) => ({ ...prev, workerUrl: clean }));
    await verifyUnlock(clean, config.accessKey);
    await syncNow({ silent: false });
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await importFullBackupJson(String(reader.result || ''));
      } catch (err) {
        showToast(`Error al importar JSON: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const storagePct =
    storageInfo.quotaBytes > 0
      ? Math.min(100, Math.max(0.5, (storageInfo.usageBytes / storageInfo.quotaBytes) * 100))
      : 4;

  return (
    <div className="space-y-6 animate-reveal">
      {/* 1. PER-THEME WALLPAPERS + DRAG-AND-DROP CUSTOM IMAGE UPLOADER + ELASTIC DIMMING & MELODIES SIDEBAR BLUR */}
      <section className="p-6 rounded-3xl theme-surface space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <ImageIcon className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>Fondos Fotográficos Independientes — Tema actual: {currentMeta.name}</span>
            </h2>
            <p className="text-xs opacity-70 mt-0.5">
              Cada uno de los 6 temas recuerda su propio fondo por separado. Elige una de las 10 fotografías o arrastra tus propias imágenes.
            </p>
          </div>
          <ThemeDropdown />
        </div>

        {/* Drag & Drop Custom Wallpaper Image Uploader */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setWallDragOver(true);
          }}
          onDragLeave={() => setWallDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setWallDragOver(false);
            const files = Array.from(e.dataTransfer?.files || []);
            files.forEach((f) => handleUploadCustomImage(f));
          }}
          onClick={() => wallFileInputRef.current?.click()}
          className={`p-5 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-3 ${
            wallDragOver ? 'theme-elevated scale-[1.01]' : 'hover:bg-white/[0.03]'
          }`}
          style={{ borderColor: wallDragOver ? 'var(--accent-primary)' : 'var(--border-color)' }}
        >
          <div
            className="w-11 h-11 rounded-2xl theme-elevated flex items-center justify-center shrink-0"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Upload className="w-5 h-5" />
          </div>
          <div className="text-center sm:text-left">
            <p className="text-xs sm:text-sm font-extrabold">
              Arrastra aquí tus propias imágenes de fondo (JPG, PNG, WebP) o haz clic para subirlas
            </p>
            <p className="text-[11px] opacity-70">
              Se optimizan automáticamente a Full-HD en IndexedDB y quedan disponibles para asignar a cualquier tema
            </p>
          </div>
          <input
            ref={wallFileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              Array.from(e.target.files || []).forEach((f) => handleUploadCustomImage(f));
              e.target.value = '';
            }}
          />
        </div>

        {/* Elastic Photo Dimming Slider (Fixed 0% -> 100% visual fill!) */}
        {wallpaper !== 'default' && (
          <div className="p-4 rounded-2xl theme-elevated space-y-3 text-xs animate-reveal">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="font-bold">Oscurecimiento / Velo ahumado independiente ({currentMeta.name}):</span>
              <span className="font-mono font-extrabold px-2.5 py-0.5 rounded-full theme-surface">
                {wallpaperDim}%
              </span>
            </div>
            <input
              type="range"
              min={dimMin}
              max={dimMax}
              value={wallpaperDim}
              onChange={(e) => setWallpaperDim(Number(e.target.value))}
              className="sonar-range w-full"
              style={{
                background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${dimFillPct}%, rgba(148,163,184,0.22) ${dimFillPct}%)`
              }}
            />
            <div className="flex justify-between text-[10px] opacity-60 font-mono">
              <span>0% (Foto 100% nítida y luminosa)</span>
              <span>50% (Equilibrado)</span>
              <span>92% (Noche profunda)</span>
            </div>
          </div>
        )}

        {/* Melodies Stream Left Sidebar Frosted Glass Controls */}
        <div className="p-4 rounded-2xl theme-elevated space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <PanelLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <div>
                <p className="font-bold">
                  Menú lateral izquierdo en Melodies Stream (Fondo ultra-difuminado)
                </p>
                <p className="text-[11px] opacity-70">
                  Permite ver el fondo aplicado detrás de las secciones con desenfoque cristalino intenso, o dejarlo sólido sin fondo.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={sidebarGlass?.showWallpaper !== false}
                onChange={(e) =>
                  setSidebarGlass((prev) => ({ ...prev, showWallpaper: e.target.checked }))
                }
                className="w-4 h-4 accent-pink-500"
              />
              <span>
                {sidebarGlass?.showWallpaper !== false
                  ? 'Fondo difuminado activo'
                  : 'Predeterminado sólido (sin fondo)'}
              </span>
            </label>
          </div>

          {sidebarGlass?.showWallpaper !== false && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="opacity-80 font-semibold">
                  Opacidad del panel lateral izquierdo:
                </span>
                <span className="font-mono font-bold">{sbOpacity}%</span>
              </div>
              <input
                type="range"
                min={sbMin}
                max={sbMax}
                value={sbOpacity}
                onChange={(e) =>
                  setSidebarGlass((prev) => ({ ...prev, opacity: Number(e.target.value) }))
                }
                className="sonar-range w-full"
                style={{
                  background: `linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) ${sbFillPct}%, rgba(148,163,184,0.22) ${sbFillPct}%)`
                }}
              />
              <div className="flex justify-between text-[10px] opacity-60 font-mono">
                <span>15% (Cristal muy translúcido)</span>
                <span>74% (Difuminado ideal)</span>
                <span>96% (Casi opaco)</span>
              </div>
            </div>
          )}
        </div>

        {/* Gallery Grid (10 Photorealistic + User Uploaded Custom Images) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {allWallpapers.map((w) => {
            const active = w.id === wallpaper;
            return (
              <div
                key={w.id}
                title={`Aplicar fondo fotográfico: ${w.name}`}
                onClick={() => setWallpaper(w.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setWallpaper(w.id);
                }}
                className={`group cursor-pointer relative rounded-2xl overflow-hidden text-left border transition-all ${
                  active ? 'ring-2 scale-[1.02]' : 'opacity-85 hover:opacity-100'
                }`}
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-color)',
                  '--tw-ring-color': 'var(--accent-primary)'
                }}
              >
                <div className="aspect-video w-full overflow-hidden bg-black/40 relative">
                  {w.url ? (
                    <img
                      src={w.url}
                      alt={w.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full" style={{ background: w.previewColor }} />
                  )}

                  {w.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        askConfirm({
                          title: 'Eliminar imagen subida',
                          message: `¿Seguro que deseas eliminar tu fondo personalizado "${w.name}"?`,
                          confirmLabel: 'Eliminar fondo',
                          onConfirm: () => removeCustomWallpaper(w.id)
                        });
                      }}
                      title="Eliminar imagen subida"
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-black/70 text-red-400 hover:bg-red-500 hover:text-white transition"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="p-2.5 theme-elevated">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[11px] font-bold truncate">{w.name}</p>
                    {active && (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                    )}
                  </div>
                  <p className="text-[10px] opacity-65 truncate">{w.subtitle}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. CUSTOM COLOR & GRADIENT STUDIO FOR ACTIVE THEME */}
      <section className="p-6 rounded-3xl theme-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Droplets className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>Personalizador de Colores y Degradados — {currentMeta.name}</span>
            </h2>
            <p className="text-xs opacity-70 mt-0.5">
              Personaliza el color sólido o degradado (ej. Rosa + Azul Cian) de este tema. El icono de la app se adapta automáticamente.
            </p>
          </div>

          {activeColorCfg.presetId && activeColorCfg.presetId !== 'default' && (
            <button
              type="button"
              title="Restaurar los colores predeterminados originales de este tema"
              onClick={resetCurrentThemeColors}
              className="px-3.5 py-2 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Volver al color predeterminado
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {COLOR_PRESETS.map((p) => {
            const active = (activeColorCfg.presetId || 'default') === p.id;
            return (
              <button
                key={p.id}
                type="button"
                title={`Aplicar combinación de color: ${p.name}`}
                onClick={() => updateCurrentThemeColors({ presetId: p.id })}
                className={`flex items-center gap-2.5 p-2.5 rounded-2xl text-left transition border ${
                  active ? 'theme-elevated ring-1' : 'hover:bg-white/5'
                }`}
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-color)',
                  '--tw-ring-color': 'var(--accent-primary)'
                }}
              >
                <span
                  className="w-6 h-6 rounded-full shrink-0 border border-white/25 shadow"
                  style={{ background: p.preview }}
                />
                <span className="text-xs font-bold truncate flex-1">{p.name}</span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 p-4 rounded-2xl theme-elevated text-xs">
          <span className="font-bold">Crear mezcla propia:</span>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="color"
              value={activeColorCfg.customPrimary || currentMeta.defaultPrimary || '#FF1E8A'}
              onChange={(e) =>
                updateCurrentThemeColors({
                  presetId: 'custom',
                  customPrimary: e.target.value,
                  customSecondary:
                    activeColorCfg.customSecondary || currentMeta.defaultSecondary || '#00E5FF'
                })
              }
              className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
            />
            <span>Color Principal</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="color"
              value={activeColorCfg.customSecondary || currentMeta.defaultSecondary || '#00E5FF'}
              onChange={(e) =>
                updateCurrentThemeColors({
                  presetId: 'custom',
                  customPrimary:
                    activeColorCfg.customPrimary || currentMeta.defaultPrimary || '#FF1E8A',
                  customSecondary: e.target.value,
                  useGradient: true
                })
              }
              className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
            />
            <span>Color Secundario / Degradado</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={Boolean(activeColorCfg.useGradient)}
              onChange={(e) =>
                updateCurrentThemeColors({
                  presetId: 'custom',
                  customPrimary:
                    activeColorCfg.customPrimary || currentMeta.defaultPrimary || '#FF1E8A',
                  customSecondary:
                    activeColorCfg.customSecondary || currentMeta.defaultSecondary || '#00E5FF',
                  useGradient: e.target.checked
                })
              }
              className="w-4 h-4 accent-pink-500"
            />
            <span>Aplicar degradado entre ambos colores</span>
          </label>
        </div>
      </section>

      {/* 3. INDEXEDDB PERSISTENCE, AUTO-SYNC, SPACE METER & JSON BACKUP */}
      <section className="p-6 rounded-3xl theme-surface space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Database className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>IndexedDB Persistente, Auto-Sincronización y Copia JSON</span>
            </h2>
            <p className="text-xs opacity-70 mt-0.5">
              Guardado local instantáneo en IndexedDB (<code className="font-mono">SonarSyncDB</code>) sin saturarlo con miniportadas (solo guarda enlaces ligeros) y sincronización remota cada 10 min solo si hubo cambios.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Sincronizar inmediatamente tus listas, bandejas y ajustes con IndexedDB y Cloudflare KV"
              onClick={() => syncNow({ silent: false })}
              disabled={syncStatus === 'syncing'}
              className="px-4 py-2 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5 hover:scale-105 transition"
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              )}
              <span>
                {lastSyncedAt
                  ? `Sincronizado (${lastSyncedAt.toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })})`
                  : 'Sincronizar ahora'}
              </span>
            </button>

            {storageInfo.persisted ? (
              <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> IndexedDB Persistente Activo
              </span>
            ) : (
              <button
                type="button"
                title="Solicitar al navegador blindaje permanente para que no borre tus datos locales de IndexedDB"
                onClick={enablePersistentStorage}
                className="theme-btn-primary px-4 py-2 text-xs flex items-center gap-1.5 shadow-md"
              >
                <ShieldCheck className="w-4 h-4" /> Hacer Persistente IndexedDB
              </button>
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl theme-elevated space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">
              Espacio utilizado: {formatBytesHuman(storageInfo.usageBytes)}
              {storageInfo.quotaBytes > 0
                ? ` de ${formatBytesHuman(storageInfo.quotaBytes)} disponibles`
                : ''}
            </span>
            <span className="font-mono opacity-75">
              IndexedDB: {formatBytesHuman(storageInfo.idbBytes)} • LocalStorage:{' '}
              {formatBytesHuman(storageInfo.localBytes)}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full overflow-hidden theme-surface">
            <div
              className="h-full rounded-full accent-gradient-bg transition-all duration-300"
              style={{
                width: `${storagePct}%`,
                backgroundColor: 'var(--accent-primary)'
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              askConfirm({
                title: 'Limpiar datos temporales innecesarios',
                message:
                  'Se eliminarán cachés antiguas del Service Worker, claves obsoletas y búsquedas sueltas del historial (tus Bandejas JD, Mis Listas, fondos subidos y claves API se conservarán intactos). ¿Continuar?',
                confirmLabel: 'Sí, optimizar espacio',
                danger: false,
                onConfirm: cleanTemporaryData
              })
            }
            title="Eliminar cachés antiguas y búsquedas temporales conservando tus listas, bandejas y claves"
            className="px-4 py-2.5 rounded-full text-xs font-bold theme-elevated hover:opacity-95 flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>Limpiar archivos y cachés innecesarias</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              title="Descargar una copia de seguridad completa en formato .JSON con tus listas, bandejas, temas y ajustes"
              onClick={exportFullBackupJson}
              className="theme-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5 shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Configuración (.JSON)</span>
            </button>

            <label className="px-4 py-2.5 rounded-full text-xs font-bold theme-elevated hover:opacity-95 flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent-secondary)' }} />
              <span>Importar Configuración (.JSON)</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportFile}
              />
            </label>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Audio & JDownloader */}
        <div className="p-6 rounded-3xl theme-surface space-y-5">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Settings className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <span>Preferencias de Audio y JDownloader</span>
          </h2>

          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl theme-elevated cursor-pointer">
              <div>
                <p className="text-xs font-bold">Filtro Edición Limpia de Estudio</p>
                <p className="text-[11px] opacity-70">
                  Desmarca automáticamente comentarios hablados o versiones en vivo repetidas al abrir un CD.
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.cleanStudioFilter}
                onChange={(e) => setConfig((c) => ({ ...c, cleanStudioFilter: e.target.checked }))}
                className="w-4 h-4 accent-pink-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl theme-elevated cursor-pointer">
              <div>
                <p className="text-xs font-bold">Auto-Iniciar descarga en JDownloader (.crawljob)</p>
                <p className="text-[11px] opacity-70">
                  Incluye autoStart=TRUE conservando la detección nativa de extensiones (.mp4 / .m4a).
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.autoStartJD}
                onChange={(e) => setConfig((c) => ({ ...c, autoStartJD: e.target.checked }))}
                className="w-4 h-4 accent-pink-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl theme-elevated cursor-pointer">
              <div>
                <p className="text-xs font-bold">Sub-paquetes numerados en .crawljob (Opcional)</p>
                <p className="text-[11px] opacity-70">
                  Añade 01, 02... al nombre del paquete sin sobrescribir la extensión real del archivo.
                </p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(config.numberedSubpackages)}
                onChange={(e) => setConfig((c) => ({ ...c, numberedSubpackages: e.target.checked }))}
                className="w-4 h-4 accent-pink-500"
              />
            </label>
          </div>

          <div className="p-4 rounded-2xl theme-elevated flex items-center justify-between">
            <div>
              <p className="text-xs font-bold">Conexión Local JDownloader (127.0.0.1:9666)</p>
              <p className="text-[11px] opacity-70">
                {jdOnline
                  ? 'JDownloader detectado y listo para Click’n’Load 2 en un clic.'
                  : 'No detectado en este dispositivo. Usa contenedores .rsdf / .crawljob o abre JD.'}
              </p>
            </div>
            <button
              type="button"
              title="Comprobar ahora si JDownloader 2 está abierto y escuchando en 127.0.0.1:9666"
              onClick={refreshJDStatus}
              className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Comprobar
            </button>
          </div>
        </div>

        {/* Right: Multi-API Pool */}
        <div className="p-6 rounded-3xl theme-surface space-y-5">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Key className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <span>Pool Unificado de APIs de YouTube (Cloudflare + Web)</span>
          </h2>

          <div className="p-4 rounded-2xl theme-elevated text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="opacity-75">Claves configuradas en Cloudflare:</span>
              <span className="font-mono font-bold" style={{ color: 'var(--accent-primary)' }}>
                {workerKeyInfo.cfKeysCount} claves
              </span>
            </div>
            {workerKeyInfo.cfKeyLabels?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {workerKeyInfo.cfKeyLabels.map((lbl) => (
                  <span key={lbl} className="px-2 py-0.5 rounded-md text-[10px] font-mono theme-surface flex items-center gap-1">
                    <Cloud className="w-3 h-3 opacity-70" /> {lbl}
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="opacity-75">Claves extra en este navegador:</span>
              <span className="font-mono font-bold">{config.extraYoutubeKeys?.length || 0} claves</span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor: 'var(--border-color)' }}>
              <span className="opacity-75">Capacidad oficial estimada hoy:</span>
              <span className="font-mono font-bold">
                {quotaStats.apiCallsToday} / {totalConfiguredKeys > 0 ? `~${estimatedDailyQuota} búsquedas` : 'Motor Interno Auto'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="opacity-75">Última clave / motor utilizado:</span>
              <span className="font-mono" style={{ color: 'var(--accent-secondary)' }}>
                {quotaStats.activeEngine} ({quotaStats.activeKeyLabel})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="opacity-75">Ahorros por caché Cloudflare KV hoy:</span>
              <span className="font-mono text-sky-400">{quotaStats.cacheHits} hits (0 cuota)</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5" /> URL del Cloudflare Worker
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={workerInput}
                onChange={(e) => setWorkerInput(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-full text-xs theme-elevated focus:outline-none"
              />
              <button
                type="button"
                title="Guardar la URL del Cloudflare Worker y sincronizar el inventario de claves API"
                onClick={handleSaveWorker}
                className="theme-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> Sincronizar
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70">
              Claves Extra Locales (Se suman sin duplicar a las de Cloudflare)
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="Pegar clave AIzaSy..."
                value={newYtKey}
                onChange={(e) => setNewYtKey(e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-full text-xs theme-elevated focus:outline-none"
              />
              <button
                type="button"
                title="Añadir esta clave de YouTube Data API v3 a la rotación automática local"
                onClick={handleAddYtKey}
                className="px-4 py-2 rounded-full text-xs font-semibold theme-elevated flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir
              </button>
            </div>
            {config.extraYoutubeKeys?.length > 0 && (
              <div className="space-y-1">
                {config.extraYoutubeKeys.map((k, idx) => (
                  <div key={idx} className="flex items-center justify-between px-3.5 py-1.5 rounded-full theme-elevated text-xs font-mono">
                    <span>WEB#{idx + 1}: {k.slice(0, 6)}••••{k.slice(-3)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm({
                          title: 'Eliminar clave API local',
                          message: `¿Seguro que quieres quitar la clave local WEB#${idx + 1}?`,
                          confirmLabel: 'Eliminar clave',
                          onConfirm: () =>
                            setConfig((prev) => ({
                              ...prev,
                              extraYoutubeKeys: prev.extraYoutubeKeys.filter((_, i) => i !== idx)
                            }))
                        })
                      }
                      title={`Quitar la clave local WEB#${idx + 1} de este navegador`}
                      className="text-red-400 hover:opacity-80"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" /> Instancias Piped (3er Respaldo)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="https://pipedapi.kavin.rocks"
                value={newPiped}
                onChange={(e) => setNewPiped(e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-full text-xs theme-elevated focus:outline-none"
              />
              <button
                type="button"
                title="Añadir servidor Piped adicional de respaldo"
                onClick={handleAddPiped}
                className="px-4 py-2 rounded-full text-xs font-semibold theme-elevated flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
