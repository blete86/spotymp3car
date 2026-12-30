import React, { useState } from 'react';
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
  Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WALLPAPERS } from '../utils/themes';
import ThemeDropdown from './ThemeDropdown';

export default function SettingsPanel() {
  const {
    wallpaper,
    setWallpaper,
    config,
    setConfig,
    jdOnline,
    refreshJDStatus,
    workerKeyInfo,
    totalConfiguredKeys,
    estimatedDailyQuota,
    quotaStats,
    verifyUnlock,
    askConfirm,
    showToast
  } = useApp();

  const [newYtKey, setNewYtKey] = useState('');
  const [newPiped, setNewPiped] = useState('');
  const [workerInput, setWorkerInput] = useState(config.workerUrl);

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
    showToast('Worker actualizado y claves sincronizadas', 'success');
  };

  return (
    <div className="space-y-6 animate-reveal">
      {/* FULL VISUAL GALLERY OF 10 SMOKY MUSICAL WALLPAPERS + DEFAULT */}
      <section className="p-6 rounded-3xl theme-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <ImageIcon className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>Fondos Atmosféricos de Estudio y Directo (10 Escenas + Predeterminado)</span>
            </h2>
            <p className="text-xs opacity-70 mt-0.5">
              Elige cualquiera de los 10 fondos con desenfoque óptico y velo ahumado o deja el fondo predeterminado de cada tema.
            </p>
          </div>
          <ThemeDropdown />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {WALLPAPERS.map((w) => {
            const active = w.id === wallpaper;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setWallpaper(w.id)}
                className={`group relative rounded-2xl overflow-hidden text-left border transition-all ${
                  active ? 'ring-2 scale-[1.02]' : 'opacity-80 hover:opacity-100'
                }`}
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-color)',
                  '--tw-ring-color': 'var(--accent-primary)'
                }}
              >
                <div className="aspect-video w-full overflow-hidden bg-black/40">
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
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Behavior & JDownloader */}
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
              onClick={refreshJDStatus}
              className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Comprobar
            </button>
          </div>
        </div>

        {/* Right: Unified Cloudflare + Local Web Multi-API Pool */}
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
