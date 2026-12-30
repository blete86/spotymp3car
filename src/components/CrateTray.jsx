import React, { useState } from 'react';
import {
  PackageCheck,
  Send,
  FileDown,
  Copy,
  Trash2,
  Disc,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  sendClickNLoad2,
  buildCrawljobContent,
  triggerDownload,
  generateRSDFContent,
  downloadDLCViaWorker
} from '../utils/jdownloader';

export default function CrateTray({ onBackToSearch }) {
  const {
    config,
    crate,
    removePackageFromCrate,
    clearCrate,
    updateHistoryStatus,
    showToast
  } = useApp();

  const [format, setFormat] = useState('crawljob'); // 'crawljob' | 'rsdf' | 'dlc'
  const [busy, setBusy] = useState(false);

  const totalTracks = crate.reduce((sum, p) => sum + (p.tracks?.length || 0), 0);

  if (!crate.length) {
    return (
      <div className="theme-card rounded-3xl p-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center theme-elevated">
          <PackageCheck className="w-8 h-8 opacity-60" style={{ color: 'var(--accent-primary)' }} />
        </div>
        <h2 className="text-lg font-bold">Tu Bandeja Multi-CD está vacía</h2>
        <p className="text-xs opacity-75 max-w-md mx-auto leading-relaxed">
          Puedes ir buscando varios álbumes, canciones o playlists y pulsar &quot;Añadir a Bandeja Multi-CD&quot;. Luego ven aquí para enviarlos todos juntos a JDownloader organizados cada uno en su propia carpeta.
        </p>
        <button
          onClick={onBackToSearch}
          className="theme-btn-primary px-5 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
        >
          <span>Ir al Buscador Musical</span>
        </button>
      </div>
    );
  }

  const markAllCrateAsSent = () => {
    const ids = crate.map((p) => p.id);
    updateHistoryStatus(ids, 'sent');
  };

  const handleCNL2All = async () => {
    setBusy(true);
    try {
      const sent = await sendClickNLoad2(crate);
      markAllCrateAsSent();
      showToast(`Enviados ${crate.length} paquetes (${sent} canciones) a JDownloader`, 'success');
    } catch (err) {
      showToast(`No se detectó JDownloader abierto en local: ${err.message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleContainerAll = async () => {
    setBusy(true);
    try {
      if (format === 'crawljob') {
        const content = buildCrawljobContent(crate, {
          cdNumbering: config.cdNumbering,
          autoStart: config.autoStartJD
        });
        triggerDownload(content, `SonarSync_${crate.length}_Discos.crawljob`);
        markAllCrateAsSent();
        showToast('Contenedor .crawljob multi-carpeta descargado', 'success');
      } else if (format === 'rsdf') {
        const allUrls = crate.flatMap((p) => p.tracks.map((t) => t.url));
        const rsdf = generateRSDFContent(allUrls);
        triggerDownload(rsdf, `SonarSync_${crate.length}_Discos.rsdf`, 'application/octet-stream');
        markAllCrateAsSent();
        showToast('Contenedor cifrado .rsdf descargado', 'success');
      } else if (format === 'dlc') {
        await downloadDLCViaWorker(config.workerUrl, config.accessKey, crate);
        markAllCrateAsSent();
        showToast('Contenedor .dlc oficial descargado desde el Worker', 'success');
      }
    } catch (err) {
      showToast(`${err.message}. Prueba formato .crawljob o .rsdf.`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAll = async () => {
    const allUrls = crate.flatMap((p) => p.tracks.map((t) => t.url)).filter(Boolean);
    await navigator.clipboard.writeText(allUrls.join('\n'));
    markAllCrateAsSent();
    showToast(`${allUrls.length} URLs copiadas al portapapeles`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="theme-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <PackageCheck className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
            <span>Bandeja de Despacho JDownloader</span>
          </h2>
          <p className="text-xs opacity-75 mt-1">
            {crate.length} álbumes/paquetes preparados • {totalTracks} pistas totales listas para sincronizar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Button 1: Click'n'Load 2 */}
          <button
            onClick={handleCNL2All}
            disabled={busy}
            className="theme-btn-primary px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-md"
          >
            <Send className="w-4 h-4" />
            <span>1. Enviar Directo a JD (CNL2)</span>
          </button>

          {/* Button 2: Container (.crawljob / .rsdf / .dlc via Worker) */}
          <div className="inline-flex rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-color)' }}>
            <button
              onClick={handleContainerAll}
              disabled={busy}
              className="px-3.5 py-2.5 text-xs font-semibold theme-elevated hover:opacity-90 flex items-center gap-1.5"
            >
              <FileDown className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>2. Contenedor .{format}</span>
            </button>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="px-2 py-2.5 text-xs font-mono theme-surface focus:outline-none border-l"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <option value="crawljob">.crawljob (Carpetas + 01-Pista)</option>
              <option value="rsdf">.rsdf (Cifrado Nativo JD)</option>
              <option value="dlc">.dlc (vía Cloudflare Worker)</option>
            </select>
          </div>

          {/* Button 3: Clipboard */}
          <button
            onClick={handleCopyAll}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold theme-elevated hover:opacity-90 flex items-center gap-1.5"
          >
            <Copy className="w-4 h-4" />
            <span>3. Copiar Enlaces</span>
          </button>

          <button
            onClick={clearCrate}
            className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Vaciar</span>
          </button>
        </div>
      </div>

      {/* Info Tip on FolderWatch */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl theme-surface text-xs opacity-85">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
        <span>
          <strong>Consejo Modo CD:</strong> Con <strong>Click&apos;n&apos;Load 2</strong> JDownloader crea una carpeta independiente por cada disco al instante si está abierto en tu PC. Si descargas <strong>.crawljob</strong> (extensión FolderWatch de JD), además renombra cada archivo como <code className="font-mono">01 - Artista - Canción</code> en el orden original del CD.
        </span>
      </div>

      {/* Packages List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {crate.map((pkg) => (
          <div key={pkg.id} className="theme-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {pkg.cover ? (
                  <img
                    src={pkg.cover}
                    alt={pkg.packageName}
                    className="w-14 h-14 rounded-2xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl theme-elevated flex items-center justify-center shrink-0">
                    <Disc className="w-6 h-6 opacity-60" />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-bold text-sm truncate">{pkg.packageName}</h3>
                  <p className="text-xs opacity-70">{pkg.tracks.length} pistas listas</p>
                </div>
              </div>

              <button
                onClick={() => removePackageFromCrate(pkg.id)}
                className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0"
                title="Quitar paquete de la bandeja"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-44 overflow-y-auto space-y-1 pr-1 border-t pt-2"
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
    </div>
  );
}
