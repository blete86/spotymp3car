import React, { useState } from 'react';
import {
  Settings,
  Key,
  Server,
  Radio,
  Save,
  Plus,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { THEMES } from '../utils/themes';

export default function SettingsPanel() {
  const {
    theme,
    setTheme,
    config,
    setConfig,
    jdOnline,
    refreshJDStatus,
    quotaStats,
    showToast
  } = useApp();

  const [newYtKey, setNewYtKey] = useState('');
  const [newPiped, setNewPiped] = useState('');
  const [workerInput, setWorkerInput] = useState(config.workerUrl);

  const handleAddYtKey = () => {
    const k = newYtKey.trim();
    if (!k) return;
    setConfig((prev) => ({
      ...prev,
      extraYoutubeKeys: [...(prev.extraYoutubeKeys || []), k]
    }));
    setNewYtKey('');
    showToast('API Key extra de YouTube añadida a la rotación', 'success');
  };

  const handleAddPiped = () => {
    const url = newPiped.trim().replace(/\/+$/, '');
    if (!url) return;
    setConfig((prev) => ({
      ...prev,
      pipedInstances: [...(prev.pipedInstances || []), url]
    }));
    setNewPiped('');
    showToast('Instancia Piped/Invidious añadida al respaldo', 'success');
  };

  const handleSaveWorker = () => {
    setConfig((prev) => ({ ...prev, workerUrl: workerInput.trim().replace(/\/+$/, '') }));
    showToast('Configuración guardada correctamente', 'success');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Left Column: Visual Themes & CD Preferences */}
      <div className="theme-card rounded-3xl p-6 space-y-5">
        <h2 className="text-lg font-extrabold flex items-center gap-2">
          <Settings className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <span>Diseño Visual y Modo CD</span>
        </h2>

        <div className="space-y-2.5">
          <label className="text-xs font-bold uppercase tracking-wider opacity-70">
            Selector de Tema SonarSync
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`p-3 rounded-2xl text-left transition border ${
                  theme === t.id ? 'theme-elevated ring-2' : 'theme-surface opacity-75 hover:opacity-100'
                }`}
                style={{
                  borderColor: 'var(--border-color)',
                  '--tw-ring-color': 'var(--accent-primary)'
                }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: t.badge }} />
                  <span className="text-xs font-bold">{t.name}</span>
                </div>
                <p className="text-[11px] opacity-70 leading-snug">{t.description}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl theme-surface cursor-pointer">
            <div>
              <p className="text-xs font-bold">Numeración automática estilo CD (01 - Pista)</p>
              <p className="text-[11px] opacity-70">
                Al generar archivos .crawljob mantiene el orden exacto de las canciones del álbum.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.cdNumbering}
              onChange={(e) => setConfig((c) => ({ ...c, cdNumbering: e.target.checked }))}
              className="w-4 h-4 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl theme-surface cursor-pointer">
            <div>
              <p className="text-xs font-bold">Filtro Edición Limpia de Estudio</p>
              <p className="text-[11px] opacity-70">
                Desmarca por defecto comentarios hablados o bonus tracks en vivo al abrir un disco.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.cleanStudioFilter}
              onChange={(e) => setConfig((c) => ({ ...c, cleanStudioFilter: e.target.checked }))}
              className="w-4 h-4 accent-emerald-400"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl theme-surface cursor-pointer">
            <div>
              <p className="text-xs font-bold">Auto-Iniciar descarga en JDownloader (.crawljob)</p>
              <p className="text-[11px] opacity-70">
                Añade autoStart=TRUE y autoConfirm=TRUE al contenedor FolderWatch.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.autoStartJD}
              onChange={(e) => setConfig((c) => ({ ...c, autoStartJD: e.target.checked }))}
              className="w-4 h-4 accent-emerald-400"
            />
          </label>
        </div>

        {/* JDownloader Local Diagnostic */}
        <div className="p-4 rounded-2xl theme-surface flex items-center justify-between">
          <div>
            <p className="text-xs font-bold">Estado JDownloader Local (127.0.0.1:9666)</p>
            <p className="text-[11px] opacity-70">
              {jdOnline
                ? 'Conectado y listo para recibir paquetes en un clic (Click’n’Load 2).'
                : 'No detectado en este navegador. Abre JDownloader o usa .crawljob / .rsdf.'}
            </p>
          </div>
          <button
            onClick={refreshJDStatus}
            className="px-3 py-2 rounded-xl text-xs font-semibold theme-elevated flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Probar
          </button>
        </div>
      </div>

      {/* Right Column: Cascading YouTube Engines, Extra API Keys & Worker */}
      <div className="theme-card rounded-3xl p-6 space-y-5">
        <h2 className="text-lg font-extrabold flex items-center gap-2">
          <Key className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <span>Motores YouTube en Cascada y API Keys</span>
        </h2>

        <div className="p-3.5 rounded-2xl theme-surface text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="opacity-75">Motor activo último match:</span>
            <span className="font-mono font-semibold" style={{ color: 'var(--accent-primary)' }}>
              {quotaStats.activeEngine}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="opacity-75">Llamadas YouTube API v3 en sesión:</span>
            <span className="font-mono">{quotaStats.apiCallsToday}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="opacity-75">Ahorros por caché Cloudflare KV:</span>
            <span className="font-mono text-sky-400">{quotaStats.cacheHits} hits (0 cuota)</span>
          </div>
        </div>

        {/* Worker URL */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" /> URL del Cloudflare Worker
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={workerInput}
              onChange={(e) => setWorkerInput(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs theme-surface focus:outline-none"
            />
            <button
              onClick={handleSaveWorker}
              className="theme-btn-primary px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Guardar
            </button>
          </div>
        </div>

        {/* Extra Rotating YouTube Data API v3 Keys */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider opacity-70">
            Claves Extra YouTube Data API v3 (Rotación Automática)
          </label>
          <p className="text-[11px] opacity-70">
            Además de la clave principal guardada en Cloudflare, puedes añadir claves secundarias aquí. Si una agota sus 100 búsquedas diarias, el Worker salta a la siguiente y después al motor interno sin API Key.
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              placeholder="AIzaSy..."
              value={newYtKey}
              onChange={(e) => setNewYtKey(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl text-xs theme-surface focus:outline-none"
            />
            <button
              onClick={handleAddYtKey}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold theme-elevated flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Añadir
            </button>
          </div>
          {config.extraYoutubeKeys?.length > 0 && (
            <div className="space-y-1">
              {config.extraYoutubeKeys.map((k, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-xl theme-surface text-xs font-mono">
                  <span>Clave #{idx + 1}: {k.slice(0, 8)}••••••••</span>
                  <button
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        extraYoutubeKeys: prev.extraYoutubeKeys.filter((_, i) => i !== idx)
                      }))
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

        {/* Editable Piped / Fallback Instances */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> Instancias Piped (3er Respaldo Configurable)
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              placeholder="https://pipedapi.kavin.rocks"
              value={newPiped}
              onChange={(e) => setNewPiped(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl text-xs theme-surface focus:outline-none"
            />
            <button
              onClick={handleAddPiped}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold theme-elevated flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Añadir
            </button>
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {(config.pipedInstances || []).map((inst, idx) => (
              <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-xl theme-surface text-xs font-mono">
                <span className="truncate">{inst}</span>
                <button
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      pipedInstances: prev.pipedInstances.filter((_, i) => i !== idx)
                    }))
                  }
                  className="text-red-400 hover:opacity-80 ml-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
