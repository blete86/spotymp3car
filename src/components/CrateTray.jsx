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
  Check,
  X,
  HelpCircle,
  Play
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
    renamePackageInCrate,
    renameTrackInCrate,
    deleteCrate,
    setDefaultCrate,
    setActiveViewCrateId,
    removePackageFromCrate,
    clearCrate,
    updateHistoryStatus,
    askConfirm,
    playSingleTrack,
    showToast
  } = useApp();

  const [format, setFormat] = useState('crawljob');
  const [busy, setBusy] = useState(false);
  const [newCrateName, setNewCrateName] = useState('');
  const [showNewInput, setShowNewInput] = useState(false);
  const [showJdHelp, setShowJdHelp] = useState(false);

  // Inline editing states
  const [editingCrate, setEditingCrate] = useState(false);
  const [crateTitleDraft, setCrateTitleDraft] = useState('');
  const [editingPkgId, setEditingPkgId] = useState(null);
  const [pkgTitleDraft, setPkgTitleDraft] = useState('');
  const [editingTrackKey, setEditingTrackKey] = useState(null); // `${pkgId}:${idx}`
  const [trackArtistDraft, setTrackArtistDraft] = useState('');
  const [trackTitleDraft, setTrackTitleDraft] = useState('');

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
        showToast(`Descargado ${cleanCrateFile}.crawljob`, 'success');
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

  return (
    <div className="space-y-6 animate-reveal">
      {/* MULTI-CRATE SELECTOR TABS */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {crateState.crates.map((c) => {
            const active = c.id === activeCrateObj?.id;
            const def = c.id === crateState.defaultCrateId;
            const count = c.packages.reduce((s, p) => s + (p.tracks?.length || 0), 0);
            return (
              <button
                key={c.id}
                type="button"
                title={`Ver contenido de la bandeja "${c.name}"`}
                onClick={() => {
                  setActiveViewCrateId(c.id);
                  setEditingCrate(false);
                }}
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
              title="Crear una nueva bandeja personalizada para organizar tus descargas"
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
              <button type="submit" title="Confirmar creación de la nueva bandeja" className="theme-btn-primary px-3 py-1.5 text-xs">
                Crear
              </button>
              <button
                type="button"
                title="Cancelar creación de bandeja"
                onClick={() => setShowNewInput(false)}
                className="px-2 py-1.5 text-xs opacity-65"
              >
                ✕
              </button>
            </form>
          )}
        </div>

        {/* Active Crate Actions (With Confirmation on Delete!) */}
        <div className="flex items-center gap-2">
          {!isDefault ? (
            <button
              type="button"
              title="Marcar esta bandeja como destino predeterminado"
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
            onClick={() => {
              setCrateTitleDraft(activeCrateObj?.name || '');
              setEditingCrate(true);
            }}
            title="Editar nombre de esta bandeja"
            className="px-3 py-1.5 rounded-full text-xs font-semibold theme-surface flex items-center gap-1.5 opacity-85 hover:opacity-100"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Renombrar</span>
          </button>

          {crateState.crates.length > 1 && (
            <button
              type="button"
              onClick={() =>
                askConfirm({
                  title: 'Eliminar bandeja completa',
                  message: `¿Seguro que quieres eliminar la bandeja "${activeCrateObj.name}" y todos los paquetes guardados dentro de ella?`,
                  confirmLabel: 'Eliminar bandeja',
                  onConfirm: () => deleteCrate(activeCrateObj.id)
                })
              }
              title="Eliminar esta bandeja"
              className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* ACTIVE CRATE HEADER + INLINE RENAME */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          {editingCrate ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renameCrate(activeCrateObj.id, crateTitleDraft);
                setEditingCrate(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                autoFocus
                value={crateTitleDraft}
                onChange={(e) => setCrateTitleDraft(e.target.value)}
                className="px-3.5 py-2 rounded-xl text-base font-extrabold theme-surface focus:outline-none"
              />
              <button type="submit" title="Guardar nuevo nombre de la bandeja" className="theme-btn-primary p-2 rounded-xl">
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Cancelar edición de nombre"
                onClick={() => setEditingCrate(false)}
                className="p-2 rounded-xl theme-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <h2 className="text-2xl font-extrabold flex items-center gap-2.5">
              <PackageCheck className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
              <span>{activeCrateObj?.name}</span>
            </h2>
          )}
          <p className="text-xs opacity-70 mt-1">
            {crate.length} álbumes/playlists • {totalTracks} canciones (puedes editar el nombre de cualquier álbum, playlist o canción con el icono del lápiz)
          </p>
        </div>

        {crate.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              title="Enviar todos los paquetes de esta bandeja directamente a JDownloader 2 abierto en tu equipo"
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
                title={`Descargar un único archivo contenedor .${format} con toda la bandeja para JDownloader 2`}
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
              title="Copiar todas las URLs de YouTube de esta bandeja al portapapeles"
              onClick={handleCopyAll}
              className="px-4 py-2.5 rounded-full text-xs font-semibold theme-surface hover:opacity-95 flex items-center gap-1.5"
            >
              <Copy className="w-4 h-4" />
              <span>3. Copiar URLs</span>
            </button>

            <button
              type="button"
              onClick={() =>
                askConfirm({
                  title: 'Vaciar bandeja',
                  message: `¿Quieres vaciar todas las canciones y discos de la bandeja "${activeCrateObj.name}"?`,
                  confirmLabel: 'Sí, vaciar bandeja',
                  onConfirm: () => clearCrate(activeCrateObj.id)
                })
              }
              title="Vaciar todos los paquetes y canciones de esta bandeja (pide confirmación)"
              className="px-3.5 py-2.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar</span>
            </button>
          </div>
        )}
      </div>

      {/* JDownloader Tip */}
      <div>
        <button
          type="button"
          title="Mostrar u ocultar consejos para filtrar solo audio e importar contenedores en JDownloader 2"
          onClick={() => setShowJdHelp((s) => !s)}
          className="text-xs font-semibold flex items-center gap-1.5 opacity-75 hover:opacity-100"
          style={{ color: 'var(--accent-primary)' }}
        >
          <HelpCircle className="w-4 h-4" />
          <span>
            {showJdHelp
              ? 'Ocultar guía JDownloader 2'
              : '¿Cómo elegir Solo Audio (MP3/M4A) o cargar .crawljob / .rsdf en JDownloader 2?'}
          </span>
        </button>

        {showJdHelp && (
          <div className="mt-2.5 p-4 rounded-2xl theme-surface text-xs space-y-2 leading-relaxed animate-reveal">
            <p>
              <strong>1. Nombres personalizados de carpetas:</strong> Si editas aquí el nombre de un álbum o playlist, JDownloader creará la carpeta exactamente con tu nuevo nombre personalizado.
            </p>
            <p>
              <strong>2. Solo Música en JDownloader:</strong> En <em>JDownloader 2 → Ajustes → Plugins → youtube.com</em> deja marcada únicamente la casilla de <em>Audio (M4A / MP3)</em>.
            </p>
          </div>
        )}
      </div>

      {/* PACKAGES GRID WITH INLINE EDIT FOR ALBUMS/PLAYLISTS AND EVERY SONG */}
      {!crate.length ? (
        <div className="py-16 text-center space-y-4">
          <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center theme-surface">
            <PackageCheck className="w-9 h-9 opacity-55" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <h3 className="text-lg font-bold">La bandeja &quot;{activeCrateObj?.name}&quot; está vacía</h3>
          <p className="text-xs opacity-70 max-w-md mx-auto">
            Busca cualquier álbum, canción o playlist y pulsa &quot;A Bandeja JD...&quot; para organizarlo aquí.
          </p>
          <button
            type="button"
            title="Volver al buscador musical para descubrir discos y listas"
            onClick={onBackToSearch}
            className="theme-btn-primary px-6 py-3 text-xs inline-flex items-center gap-2"
          >
            <span>Ir al Buscador Musical</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {crate.map((pkg) => {
            const isEditingPkg = editingPkgId === pkg.id;
            return (
              <div key={pkg.id} className="p-5 rounded-3xl theme-surface space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    {pkg.cover ? (
                      <img
                        src={pkg.cover}
                        alt={pkg.packageName}
                        className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 shadow-lg"
                      />
                    ) : (
                      <div className="w-18 h-18 rounded-2xl theme-elevated flex items-center justify-center shrink-0">
                        <Disc className="w-8 h-8 opacity-50" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      {isEditingPkg ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            renamePackageInCrate(activeCrateObj.id, pkg.id, pkgTitleDraft);
                            setEditingPkgId(null);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={pkgTitleDraft}
                            onChange={(e) => setPkgTitleDraft(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl text-xs font-bold theme-elevated focus:outline-none"
                          />
                          <button type="submit" title="Guardar nuevo nombre del paquete" className="theme-btn-primary p-1.5 rounded-lg shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Cancelar edición del paquete"
                            onClick={() => setEditingPkgId(null)}
                            className="p-1.5 rounded-lg theme-elevated shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-extrabold text-sm sm:text-base truncate">
                            {pkg.packageName}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setPkgTitleDraft(pkg.packageName);
                              setEditingPkgId(pkg.id);
                            }}
                            title="Editar nombre del álbum o playlist"
                            className="p-1.5 rounded-lg hover:bg-white/10 opacity-65 hover:opacity-100 shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <p className="text-xs opacity-70 mt-0.5">{pkg.tracks.length} pistas listas</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: 'Quitar paquete de la bandeja',
                        message: `¿Seguro que deseas quitar "${pkg.packageName}" de la bandeja "${activeCrateObj.name}"?`,
                        confirmLabel: 'Quitar paquete',
                        onConfirm: () => removePackageFromCrate(pkg.id, activeCrateObj.id)
                      })
                    }
                    className="p-2.5 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0"
                    title="Quitar álbum/playlist de esta bandeja"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Track list with inline song title/artist editing */}
                <div
                  className="max-h-56 overflow-y-auto space-y-1.5 pr-1 border-t pt-3"
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  {pkg.tracks.map((t, idx) => {
                    const tKey = `${pkg.id}:${idx}`;
                    const isEditingTrk = editingTrackKey === tKey;
                    return (
                      <div key={tKey} className="text-xs py-1">
                        {isEditingTrk ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              renameTrackInCrate(
                                activeCrateObj.id,
                                pkg.id,
                                idx,
                                trackArtistDraft,
                                trackTitleDraft
                              );
                              setEditingTrackKey(null);
                            }}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-1.5"
                          >
                            <input
                              type="text"
                              placeholder="Artista"
                              value={trackArtistDraft}
                              onChange={(e) => setTrackArtistDraft(e.target.value)}
                              className="w-28 px-2 py-1 rounded-lg theme-elevated focus:outline-none"
                            />
                            <input
                              type="text"
                              autoFocus
                              placeholder="Título de canción"
                              value={trackTitleDraft}
                              onChange={(e) => setTrackTitleDraft(e.target.value)}
                              className="flex-1 min-w-[120px] px-2 py-1 rounded-lg theme-elevated focus:outline-none"
                            />
                            <button type="submit" title="Guardar cambios en artista y título" className="theme-btn-primary p-1 rounded-lg">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Cancelar edición de la pista"
                              onClick={() => setEditingTrackKey(null)}
                              className="p-1 rounded-lg theme-elevated"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center justify-between gap-2 group">
                            <span className="truncate pr-1 flex-1">
                              <span className="font-mono opacity-50 mr-2">
                                {String(t.trackNumber || idx + 1).padStart(2, '0')}
                              </span>
                              {t.artist ? `${t.artist} — ` : ''}
                              <span className="font-medium">{t.title}</span>
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  playSingleTrack({
                                    ...t,
                                    cover: pkg.cover
                                  })
                                }
                                title="Escuchar canción"
                                className="opacity-65 hover:opacity-100 p-1"
                                style={{ color: 'var(--accent-primary)' }}
                              >
                                <Play className="w-3 h-3 fill-current" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTrackArtistDraft(t.artist || '');
                                  setTrackTitleDraft(t.title || '');
                                  setEditingTrackKey(tKey);
                                }}
                                title="Editar nombre de canción"
                                className="opacity-55 hover:opacity-100 p-1"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              <a
                                href={t.url}
                                target="_blank"
                                rel="noreferrer"
                                className="opacity-55 hover:opacity-100 p-1"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
