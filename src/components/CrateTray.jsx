import React, { useState } from 'react';
import {
  PackageCheck,
  Send,
  FileDown,
  Copy,
  Trash2,
  Disc,
  ExternalLink,
  Star,
  FolderPlus,
  Edit3,
  HelpCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  sendClickNLoad2,
  buildCrawljobContent,
  triggerDownload,
  generateRSDFContent,
  downloadDLCViaWorker,
  sanitizeFilename
} from '../utils/jdownloader';

export default function CrateTray({ onBackToSearch }) {
  const {
    config,
    crate,
    activeCrateObj,
    crateState,
    createCrate,
    renameCrate,
    deleteCrate,
    setDefaultCrate,
    setActiveViewCrateId,
    removePackageFromCrate,
    clearCrate,
    updateHistoryStatus,
    showToast
  } = useApp();

  const [format, setFormat] = useState('crawljob');
  const [busy, setBusy] = useState(false);
  const [newCrateName, setNewCrateName] = useState('');
  const [showNewInput, setShowNewInput] = useState(false);
  const [showJdHelp, setShowJdHelp] = useState(false);

  const totalTracks = crate.reduce((sum, p) => sum + (p.tracks?.length || 0), 0);
  const isDefault = activeCrateObj?.id === crateState.defaultCrateId;

  const markCrateAsSent = () => {
    const ids = crate.map((p) => p.id);
    updateHistoryStatus(ids, 'sent');
  };

  const handleCNL2All = async () => {
    if (!crate.length) return;
    setBusy(true);
    try {
      const sent = await sendClickNLoad2(crate);
      markCrateAsSent();
      showToast(`Bandeja "${activeCrateObj.name}" enviada a JDownloader (${sent} pistas)`, 'success');
    } catch (err) {
      showToast(`JDownloader local no detectado: ${err.message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleContainerAll = async () => {
    if (!crate.length) return;
    setBusy(true);
    const cleanCrateFile = sanitizeFilename(activeCrateObj?.name || 'SonarSync') || 'SonarSync';
    try {
      if (format === 'crawljob') {
        const content = buildCrawljobContent(crate, {
          autoStart: config.autoStartJD,
          numberedSubpackages: config.numberedSubpackages
        });
        triggerDownload(content, `${cleanCrateFile}.crawljob`);
        markCrateAsSent();
        showToast(`Descargado ${cleanCrateFile}.crawljob (formatos mp4/m4a nativos)`, 'success');
      } else if (format === 'rsdf') {
        const allUrls = crate.flatMap((p) => p.tracks.map((t) => t.url));
        const rsdf = generateRSDFContent(allUrls);
        triggerDownload(rsdf, `${cleanCrateFile}.rsdf`, 'application/octet-stream');
        markCrateAsSent();
        showToast(`Contenedor cifrado ${cleanCrateFile}.rsdf descargado`, 'success');
      } else if (format === 'dlc') {
        await downloadDLCViaWorker(config.workerUrl, config.accessKey, crate);
        markCrateAsSent();
        showToast('Contenedor .dlc descargado', 'success');
      }
    } catch (err) {
      showToast(`${err.message}. Usa .crawljob o .rsdf.`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAll = async () => {
    const allUrls = crate.flatMap((p) => p.tracks.map((t) => t.url)).filter(Boolean);
    await navigator.clipboard.writeText(allUrls.join('\n'));
    markCrateAsSent();
    showToast(`${allUrls.length} URLs copiadas al portapapeles`, 'success');
  };

  const handleCreateCrate = (e) => {
    e.preventDefault();
    if (!newCrateName.trim()) return;
    createCrate(newCrateName.trim(), false);
    setNewCrateName('');
    setShowNewInput(false);
  };

  const handlePromptRename = () => {
    const next = window.prompt('Nuevo nombre para esta bandeja:', activeCrateObj?.name || '');
    if (next && next.trim()) renameCrate(activeCrateObj.id, next.trim());
  };

  return (
    <div className="space-y-6 animate-reveal">
      {/* MULTI-CRATE SELECTOR TABS */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
           style={{ borderColor: 'var(--border-color)' }}>
        <div className="flex flex-wrap items-center gap-2">
          {crateState.crates.map((c) => {
            const active = c.id === activeCrateObj?.id;
            const def = c.id === crateState.defaultCrateId;
            const count = c.packages.reduce((s, p) => s + (p.tracks?.length || 0), 0);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveViewCrateId(c.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
                  active ? 'theme-btn-primary animate-elastic shadow-md' : 'theme-surface opacity-75 hover:opacity-100'
                }`}
              >
                {def && <Star className="w-3.5 h-3.5 fill-current" />}
                <span>{c.name}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-black/20">
                  {count}
                </span>
              </button>
            );
          })}

          {!showNewInput ? (
            <button
              type="button"
              onClick={() => setShowNewInput(true)}
              className="px-3.5 py-2 rounded-full text-xs font-semibold theme-surface hover:opacity-100 opacity-80 flex items-center gap-1.5"
            >
              <FolderPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>+ Nueva Bandeja</span>
            </button>
          ) : (
            <form onSubmit={handleCreateCrate} className="inline-flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                placeholder="Nombre de bandeja..."
                value={newCrateName}
                onChange={(e) => setNewCrateName(e.target.value)}
                className="px-3 py-1.5 rounded-full text-xs theme-surface focus:outline-none"
              />
              <button type="submit" className="theme-btn-primary px-3 py-1.5 text-xs">
                Crear
              </button>
              <button
                type="button"
                onClick={() => setShowNewInput(false)}
                className="px-2 py-1.5 text-xs opacity-65"
              >
                ✕
              </button>
            </form>
          )}
        </div>

        {/* Active Crate Management Actions */}
        <div className="flex items-center gap-2">
          {!isDefault ? (
            <button
              type="button"
              onClick={() => setDefaultCrate(activeCrateObj.id)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5 hover:opacity-100 opacity-85"
            >
              <Star className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Hacer Predeterminada</span>
            </button>
          ) : (
            <span
              className="px-3 py-1.5 rounded-full text-[11px] font-mono theme-elevated flex items-center gap-1.5"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Star className="w-3.5 h-3.5 fill-current" /> Predeterminada
            </span>
          )}

          <button
            type="button"
            onClick={handlePromptRename}
            title="Renombrar bandeja"
            className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>

          {crateState.crates.length > 1 && (
            <button
              type="button"
              onClick={() => deleteCrate(activeCrateObj.id)}
              title="Eliminar esta bandeja"
              className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ACTIVE CRATE HEADER & EXPORT CONTROLS */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold flex items-center gap-2.5">
            <PackageCheck className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
            <span>{activeCrateObj?.name}</span>
          </h2>
          <p className="text-xs opacity-70 mt-1">
            {crate.length} álbumes/paquetes en esta bandeja • {totalTracks} pistas listas para JDownloader
          </p>
        </div>

        {crate.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCNL2All}
              disabled={busy}
              className="theme-btn-primary px-5 py-2.5 text-xs flex items-center gap-2 shadow-lg"
            >
              <Send className="w-4 h-4" />
              <span>1. Enviar Directo a JD</span>
            </button>

            <div className="inline-flex rounded-full overflow-hidden theme-surface">
              <button
                type="button"
                onClick={handleContainerAll}
                disabled={busy}
                className="px-4 py-2.5 text-xs font-semibold hover:bg-white/5 flex items-center gap-1.5"
              >
                <FileDown className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>2. Descargar .{format}</span>
              </button>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="px-2.5 py-2.5 text-xs font-mono bg-transparent focus:outline-none border-l"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <option value="crawljob" className="bg-neutral-900 text-white">.crawljob (FolderWatch)</option>
                <option value="rsdf" className="bg-neutral-900 text-white">.rsdf (Contenedor JD)</option>
                <option value="dlc" className="bg-neutral-900 text-white">.dlc (vía Worker)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleCopyAll}
              className="px-4 py-2.5 rounded-full text-xs font-semibold theme-surface hover:opacity-95 flex items-center gap-1.5"
            >
              <Copy className="w-4 h-4" />
              <span>3. Copiar URLs</span>
            </button>

            <button
              type="button"
              onClick={() => clearCrate(activeCrateObj.id)}
              className="px-3.5 py-2.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar</span>
            </button>
          </div>
        )}
      </div>

      {/* Collapsible JDownloader Audio/Video Recognition Tip */}
      <div>
        <button
          type="button"
          onClick={() => setShowJdHelp((s) => !s)}
          className="text-xs font-semibold flex items-center gap-1.5 opacity-75 hover:opacity-100"
          style={{ color: 'var(--accent-primary)' }}
        >
          <HelpCircle className="w-4 h-4" />
          <span>
            {showJdHelp
              ? 'Ocultar guía de formatos Audio/Vídeo y contenedores en JDownloader 2'
              : '¿Cómo elegir Solo Audio (MP3/M4A) o abrir contenedores .crawljob / .rsdf en JDownloader 2?'}
          </span>
        </button>

        {showJdHelp && (
          <div className="mt-2.5 p-4 rounded-2xl theme-surface text-xs space-y-2 leading-relaxed animate-reveal">
            <p>
              <strong>1. Reconocimiento nativo MP4 / M4A / MP3 (Corregido):</strong> Los contenedores <code className="font-mono">.crawljob</code> y <code className="font-mono">.rsdf</code> ahora conservan la detección nativa del plugin de YouTube sin sobreescribir la extensión, por lo que JDownloader ya no los marca como <em>&quot;Otros&quot;</em>.
            </p>
            <p>
              <strong>2. Cómo cargar cada contenedor:</strong> Los archivos <code className="font-mono">.rsdf</code> se abren con doble clic o desde <em>JDownloader → Archivo → Cargar contenedor de enlaces</em>. Los archivos <code className="font-mono">.crawljob</code> se copian dentro de la subcarpeta <code className="font-mono">folderwatch</code> de JDownloader (con la extensión <em>FolderWatch</em> activa).
            </p>
            <p>
              <strong>3. Para que JDownloader baje SOLO MÚSICA (sin vídeo ni miniaturas):</strong> En JDownloader 2 entra en <em>Ajustes → Plugins → busca &quot;youtube.com&quot;</em> y desmarca las casillas de <em>Vídeo / Imagen / Subtítulos</em> dejando solo <em>Audio (M4A / AAC / MP3)</em>.
            </p>
          </div>
        )}
      </div>

      {/* PACKAGES GRID WITH LARGE COVERS */}
      {!crate.length ? (
        <div className="py-16 text-center space-y-4">
          <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center theme-surface">
            <PackageCheck className="w-9 h-9 opacity-55" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <h3 className="text-lg font-bold">La bandeja &quot;{activeCrateObj?.name}&quot; está vacía</h3>
          <p className="text-xs opacity-70 max-w-md mx-auto">
            Busca cualquier álbum, canción o discografía y pulsa &quot;Añadir a Bandeja...&quot; para organizarlo aquí.
          </p>
          <button
            type="button"
            onClick={onBackToSearch}
            className="theme-btn-primary px-6 py-3 text-xs inline-flex items-center gap-2"
          >
            <span>Ir al Buscador Musical</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {crate.map((pkg) => (
            <div key={pkg.id} className="p-5 rounded-3xl theme-surface space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {pkg.cover ? (
                    <img
                      src={pkg.cover}
                      alt={pkg.packageName}
                      className="w-20 h-20 rounded-2xl object-cover shrink-0 shadow-lg"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl theme-elevated flex items-center justify-center shrink-0">
                      <Disc className="w-8 h-8 opacity-50" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base truncate">{pkg.packageName}</h3>
                    <p className="text-xs opacity-70 mt-0.5">{pkg.tracks.length} pistas listas</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removePackageFromCrate(pkg.id, activeCrateObj.id)}
                  className="p-2.5 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0"
                  title="Quitar álbum de esta bandeja"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 border-t pt-3"
                   style={{ borderColor: 'var(--border-color)' }}>
                {pkg.tracks.map((t, idx) => (
                  <div key={`${pkg.id}-${idx}`} className="flex items-center justify-between text-xs py-1">
                    <span className="truncate pr-2">
                      <span className="font-mono opacity-50 mr-2">
                        {String(t.trackNumber || idx + 1).padStart(2, '0')}
                      </span>
                      {t.artist} — {t.title}
                    </span>
                    <a
                      href={t.url}
                      target="_blank"
                      rel="noreferrer"
                      className="opacity-60 hover:opacity-100 shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
