import React, { useState, useRef } from 'react';
import {
  CarFront,
  Upload,
  FolderOpen,
  Wrench,
  Archive,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Play,
  Download,
  FlaskConical,
  Loader2
} from 'lucide-react';
import { analyzeAudioFile, sanitizeCarFilename } from '../utils/caraudio/mp3-analyzer';
import { convertAudioToCarMp3 } from '../utils/caraudio/mp3-converter';
import { buildClientZip } from '../utils/caraudio/zip-builder';
import { useApp } from '../context/AppContext';

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.flac'];

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CarAudioFixerPanel() {
  const { askConfirm, showToast, logCarAudioFix } = useApp();

  const [items, setItems] = useState([]);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Car Stereo Profile Options (matching original CarAudio Fixer specs)
  const [bitrate, setBitrate] = useState('192');
  const [channels, setChannels] = useState('stereo');
  const [cleanNames, setCleanNames] = useState(true);
  const [writeId3, setWriteId3] = useState(true);

  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const isSupportedAudioFile = (file) => {
    if (file.type && file.type.startsWith('audio/')) return true;
    const lower = file.name.toLowerCase();
    return AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
  };

  const computeOutputName = (file, idx) => {
    if (cleanNames) {
      return sanitizeCarFilename(file.name, idx);
    }
    const base = file.name.replace(/\.[^/.]+$/, '');
    return `${base}_car.mp3`;
  };

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(isSupportedAudioFile);
    if (!files.length) {
      showToast('No se detectaron archivos de audio compatibles.', 'error');
      return;
    }

    const newEntries = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`;
      const report = await analyzeAudioFile(file);
      newEntries.push({
        id,
        file,
        report,
        status: 'analyzed', // 'analyzed' | 'converting' | 'fixed' | 'error'
        progress: 0,
        statusText: report.needsFix
          ? 'Requiere reparación para auto'
          : 'Compatible (puedes re-normalizar si falla)',
        outputBlob: null,
        outputName: sanitizeCarFilename(file.name, items.length + i),
        outputUrl: null
      });
    }

    setItems((prev) => [...prev, ...newEntries]);
    showToast(`Analizados ${newEntries.length} archivo(s) localmente`, 'info');
  };

  // Built-in Demo Generator ("Falso MP3 WAV/RIFF 48 kHz con emojis")
  const handleLoadDemo = async () => {
    const sampleRate = 48000;
    const durationSec = 2.5;
    const numSamples = Math.floor(sampleRate * durationSec);
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.min(1, t * 8) * Math.exp(-t * 1.1);
      const wave =
        0.45 * Math.sin(2 * Math.PI * 261.63 * t) +
        0.3 * Math.sin(2 * Math.PI * 329.63 * t) +
        0.25 * Math.sin(2 * Math.PI * 392.0 * t);
      const sample = Math.max(-1, Math.min(1, wave * env));
      view.setInt16(44 + i * 2, sample * 0x7fff, true);
    }

    const demoFile = new File(
      [buffer],
      'Canción Éxito #1 (Falso MP3 48kHz) 🚗🎵.mp3',
      { type: 'audio/mpeg' }
    );
    await addFiles([demoFile]);
  };

  const processSingleItem = async (targetItem, index) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === targetItem.id
          ? { ...it, status: 'converting', progress: 4, statusText: 'Iniciando en navegador...' }
          : it
      )
    );

    try {
      const opts = {
        bitrateKbps: Number(bitrate),
        channels,
        cleanNames,
        writeId3v23: writeId3
      };

      const blob = await convertAudioToCarMp3(targetItem.file, opts, (pct, msg) => {
        setItems((prev) =>
          prev.map((it) =>
            it.id === targetItem.id ? { ...it, progress: pct, statusText: msg } : it
          )
        );
      });

      const outName = computeOutputName(targetItem.file, index);
      const outUrl = URL.createObjectURL(blob);
      logCarAudioFix(1);

      setItems((prev) =>
        prev.map((it) => {
          if (it.id !== targetItem.id) return it;
          if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
          return {
            ...it,
            outputBlob: blob,
            outputName: outName,
            outputUrl: outUrl,
            status: 'fixed',
            progress: 100,
            statusText: `Convertido en local a MP3 CBR ${opts.bitrateKbps} kbps · 44.1 kHz · ID3v2.3`
          };
        })
      );
    } catch (err) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === targetItem.id
            ? {
                ...it,
                status: 'error',
                statusText: err.message || 'Error al decodificar o convertir el archivo.'
              }
            : it
        )
      );
    }
  };

  const handleFixAll = async () => {
    if (isProcessingBatch || !items.length) return;
    setIsProcessingBatch(true);
    for (let i = 0; i < items.length; i++) {
      if (items[i].status !== 'fixed') {
        await processSingleItem(items[i], i);
      }
    }
    setIsProcessingBatch(false);
    showToast('Todas las pistas han sido reparadas para USB de auto', 'success');
  };

  const handleDownloadZip = async () => {
    const fixedItems = items.filter((it) => it.status === 'fixed' && it.outputBlob);
    if (!fixedItems.length) return;

    setIsZipping(true);
    try {
      const usedNames = new Set();
      const entries = fixedItems.map((item, idx) => {
        let finalName = computeOutputName(item.file, idx);
        if (usedNames.has(finalName.toLowerCase())) {
          const base = finalName.replace(/\.mp3$/i, '');
          finalName = `${base}_${idx + 1}.mp3`;
        }
        usedNames.add(finalName.toLowerCase());
        return { name: finalName, blob: item.outputBlob };
      });

      const zipBlob = await buildClientZip(entries);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'USB_Auto_MP3_Reparados.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast('Descargado USB_Auto_MP3_Reparados.zip', 'success');
    } finally {
      setIsZipping(false);
    }
  };

  const removeItem = (item) => {
    askConfirm({
      title: 'Quitar pista de CarAudio Fixer',
      message: `¿Seguro que quieres quitar "${item.report.originalName}" de la cola de reparación?`,
      confirmLabel: 'Quitar pista',
      onConfirm: () => {
        if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
        setItems((prev) => prev.filter((i) => i.id !== item.id));
      }
    });
  };

  const handleClearQueue = () => {
    askConfirm({
      title: 'Limpiar cola de CarAudio Fixer',
      message: `¿Seguro que deseas vaciar las ${items.length} pistas cargadas en CarAudio Fixer?`,
      confirmLabel: 'Sí, limpiar lista',
      onConfirm: () => {
        items.forEach((it) => {
          if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
        });
        setItems([]);
      }
    });
  };

  const totalCount = items.length;
  const issuesCount = items.filter((i) => i.report.needsFix).length;
  const fixedCount = items.filter((i) => i.status === 'fixed').length;

  return (
    <div className="space-y-6 animate-reveal">
      {/* Header & 100% Client-Side Guarantee */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
            <CarFront className="w-7 h-7" style={{ color: 'var(--accent-primary)' }} />
            <span>CarAudio Fixer · USB Auto</span>
          </h2>
          <p className="text-xs sm:text-sm opacity-75 mt-1">
            Diagnostica y repara falsos MP3 (M4A/Opus/WAV), VBR, 48 kHz, ID3v2.4 y nombres conflictivos para radios y USB FAT32 de coche.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-mono theme-elevated self-start">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>0 Servidores · 100% Navegador (Web Worker)</span>
        </div>
      </div>

      {/* Main Grid: Dropzone + Car Stereo Preset */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer?.files?.length) {
              await addFiles(e.dataTransfer.files);
            }
          }}
          title="Seleccionar archivos de audio sueltos desde tu dispositivo para diagnosticar y reparar"
              onClick={() => fileInputRef.current?.click()}
          className={`lg:col-span-7 p-7 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            dragOver ? 'theme-elevated scale-[1.01]' : 'theme-surface hover:opacity-95'
          }`}
          style={{
            borderColor: dragOver ? 'var(--accent-primary)' : 'var(--border-color)'
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl theme-elevated flex items-center justify-center mb-3"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Upload className="w-7 h-7" />
          </div>
          <h3 className="text-base sm:text-lg font-extrabold">
            Arrastra aquí tus MP3 que el coche no reconoce o salta
          </h3>
          <p className="text-xs opacity-70 max-w-md mt-1.5 leading-relaxed">
            Acepta archivos sueltos o carpetas USB enteras (MP3 VBR, 48 kHz, ID3v2.4, falsos MP3 descargados, WAV, M4A, OGG, Opus, FLAC) sin subir nada a Internet.
          </p>

          <div
            className="flex flex-wrap items-center justify-center gap-2.5 mt-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              title="Seleccionar archivos de audio sueltos desde tu dispositivo para diagnosticar y reparar"
              onClick={() => fileInputRef.current?.click()}
              className="theme-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Seleccionar archivos
            </button>

            <button
              type="button"
              title="Seleccionar una carpeta USB completa para analizar todas sus canciones de golpe"
              onClick={() => folderInputRef.current?.click()}
              className="px-4 py-2.5 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5 hover:opacity-90"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Seleccionar carpeta USB
            </button>

            <button
              type="button"
              title="Generar una pista de prueba con errores típicos (falso MP3 48 kHz + emojis) para probar el reparador"
              onClick={handleLoadDemo}
              className="px-4 py-2.5 rounded-full text-xs font-semibold theme-surface border flex items-center gap-1.5 hover:opacity-95"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <FlaskConical className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Pista de prueba con fallos</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,audio/*"
            className="hidden"
            onChange={async (e) => {
              await addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            webkitdirectory=""
            directory=""
            multiple
            className="hidden"
            onChange={async (e) => {
              await addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {/* Car Stereo Profile Config */}
        <aside className="lg:col-span-5 p-6 rounded-3xl theme-surface space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold">Perfil Estéreo Auto</h3>
            <span
              className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full theme-elevated"
              style={{ color: 'var(--accent-primary)' }}
            >
              Máxima compatibilidad
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold opacity-75">
              Calidad Bitrate Constante (CBR)
            </label>
            <select
              value={bitrate}
              onChange={(e) => setBitrate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold theme-elevated focus:outline-none"
            >
              <option value="128" className="bg-neutral-900 text-white">128 kbps CBR (Ultra compatible / Ligero)</option>
              <option value="192" className="bg-neutral-900 text-white">192 kbps CBR (Recomendado Estéreo Auto)</option>
              <option value="320" className="bg-neutral-900 text-white">320 kbps CBR (Máxima fidelidad)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold opacity-75">
              Canales y Frecuencia
            </label>
            <select
              value={channels}
              onChange={(e) => setChannels(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold theme-elevated focus:outline-none"
            >
              <option value="stereo" className="bg-neutral-900 text-white">Estéreo · 44.100 Hz (Estándar CD/USB)</option>
              <option value="mono" className="bg-neutral-900 text-white">Mono · 44.100 Hz</option>
            </select>
          </div>

          <label className="flex items-start gap-2.5 text-xs cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={cleanNames}
              onChange={(e) => setCleanNames(e.target.checked)}
              className="mt-0.5 accent-pink-500"
            />
            <span className="opacity-85">
              Limpiar nombres para USB FAT32 (quitar acentos, eñes, emojis y más de 60 caracteres)
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={writeId3}
              onChange={(e) => setWriteId3(e.target.checked)}
              className="mt-0.5 accent-pink-500"
            />
            <span className="opacity-85">
              Reemplazar etiquetas y carátulas pesadas por cabecera limpia <strong>ID3v2.3</strong>
            </span>
          </label>
        </aside>
      </div>

      {/* Queue & Diagnosis */}
      <div className="p-5 sm:p-6 rounded-3xl theme-surface space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
             style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-full theme-elevated">
              Archivos: <strong>{totalCount}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-400">
              Con problemas: <strong>{issuesCount}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-400">
              Reparados: <strong>{fixedCount}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Recodificar todas las pistas pendientes a MP3 CBR 44.1 kHz compatible con estéreos de coche"
              onClick={handleFixAll}
              disabled={totalCount === 0 || isProcessingBatch || fixedCount === totalCount}
              className="theme-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
            >
              {isProcessingBatch ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wrench className="w-3.5 h-3.5" />
              )}
              <span>Reparar todos</span>
            </button>

            <button
              type="button"
              title="Empaquetar y descargar todos los MP3 ya reparados en un archivo ZIP listo para tu pendrive USB"
              onClick={handleDownloadZip}
              disabled={fixedCount === 0 || isProcessingBatch || isZipping}
              className="px-4 py-2.5 rounded-full text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 flex items-center gap-1.5 transition"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{isZipping ? 'Generando ZIP...' : 'Descargar ZIP para USB'}</span>
            </button>

            <button
              type="button"
              title="Vaciar toda la lista de archivos cargados en CarAudio USB (pide confirmación)"
              onClick={handleClearQueue}
              disabled={totalCount === 0 || isProcessingBatch}
              className="px-3.5 py-2.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20 disabled:opacity-40 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar lista</span>
            </button>
          </div>
        </div>

        {totalCount === 0 ? (
          <div className="py-10 text-center text-xs opacity-70 max-w-lg mx-auto leading-relaxed">
            Todavía no hay archivos en la cola. Arrastra aquí los audios descargados de JDownloader o pulsa{' '}
            <strong>&quot;Pista de prueba con fallos&quot;</strong> para comprobar el diagnóstico y recodificación local a MP3 CBR 44.1 kHz.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const r = item.report;
              const targetName = computeOutputName(item.file, idx);

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl theme-elevated space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <h4 className="font-bold text-sm truncate">{r.originalName}</h4>
                      <p className="text-xs font-mono opacity-70 truncate">
                        → Salida USB: {targetName}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {item.status === 'fixed' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Listo para USB Auto
                          </span>
                        ) : r.needsFix ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-400 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> {r.issues.length} incompatibilidad(es)
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400">
                            Estándar compatible
                          </span>
                        )}

                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono theme-surface">
                          {r.detectedContainer}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono theme-surface">
                          {formatBytes(r.sizeBytes)}
                        </span>
                        {r.sampleRate && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono theme-surface">
                            {r.sampleRate} Hz
                          </span>
                        )}
                        {r.bitrateKbps && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono theme-surface">
                            {r.isVbr ? 'VBR' : 'CBR'} ~{r.bitrateKbps} kbps
                          </span>
                        )}
                        {r.id3Version !== 'Ninguna' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono theme-surface">
                            {r.id3Version}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {item.status === 'fixed' && item.outputUrl ? (
                        <>
                          <audio controls src={item.outputUrl} className="h-8 w-44 sm:w-56" />
                          <a
                            href={item.outputUrl}
                            download={item.outputName}
                            className="px-3.5 py-2 rounded-full text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" /> MP3
                          </a>
                        </>
                      ) : (
                        <button
                          type="button"
                          title="Reparar y convertir esta pista individual a MP3 CBR compatible con auto"
                          onClick={() => processSingleItem(item, idx)}
                          disabled={item.status === 'converting' || isProcessingBatch}
                          className="theme-btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
                        >
                          <Play className="w-3 h-3 fill-current" /> Reparar pista
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => removeItem(item)}
                        disabled={item.status === 'converting' || isProcessingBatch}
                        className="p-2 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500/20"
                        title="Quitar archivo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.status === 'fixed' ? (
                    <ul className="text-xs opacity-80 list-disc pl-5 space-y-0.5">
                      <li>
                        Audio recodificado localmente en Web Worker a MPEG-1 Layer III CBR ({bitrate} kbps, 44.100 Hz).
                      </li>
                      <li>
                        Cabecera ID3v2.3 limpia y nombre FAT32 seguro: <strong>{item.outputName}</strong> (
                        {formatBytes(item.outputBlob?.size || 0)}).
                      </li>
                    </ul>
                  ) : (
                    r.issues.length > 0 && (
                      <ul className="text-xs text-amber-300/90 list-disc pl-5 space-y-0.5">
                        {r.issues.map((iss, k) => (
                          <li key={k}>{iss}</li>
                        ))}
                      </ul>
                    )
                  )}

                  {item.status === 'converting' && (
                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-full overflow-hidden theme-surface">
                        <div
                          className="h-full transition-all duration-200"
                          style={{
                            width: `${item.progress}%`,
                            backgroundColor: 'var(--accent-primary)'
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono opacity-75">
                        <span>{item.statusText}</span>
                        <span>{item.progress}%</span>
                      </div>
                    </div>
                  )}

                  {item.status === 'error' && (
                    <p className="text-xs text-red-400">{item.statusText}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Educational Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        <div className="p-4 rounded-2xl theme-surface space-y-1">
          <h4 className="font-extrabold">1. Adiós a los &quot;Falsos MP3&quot;</h4>
          <p className="opacity-70 leading-relaxed">
            Muchas descargas guardan AAC/M4A u Opus con extensión .mp3. Aquí se recodifican a MPEG-1 Layer III auténtico.
          </p>
        </div>
        <div className="p-4 rounded-2xl theme-surface space-y-1">
          <h4 className="font-extrabold">2. De VBR / 48 kHz a CBR 44.1 kHz</h4>
          <p className="opacity-70 leading-relaxed">
            Las radios de coche suelen saltar pistas VBR o a 48 kHz. Forzamos bitrate constante a 44.100 Hz.
          </p>
        </div>
        <div className="p-4 rounded-2xl theme-surface space-y-1">
          <h4 className="font-extrabold">3. Etiquetas Limpias ID3v2.3</h4>
          <p className="opacity-70 leading-relaxed">
            Sustituye etiquetas ID3v2.4 y carátulas pesadas que bloquean lectores USB por cabeceras ligeras Latin-1.
          </p>
        </div>
        <div className="p-4 rounded-2xl theme-surface space-y-1">
          <h4 className="font-extrabold">4. Nombres Seguros FAT32</h4>
          <p className="opacity-70 leading-relaxed">
            Elimina tildes, eñes, emojis y nombres mayores de 60 caracteres para que todas aparezcan en el coche.
          </p>
        </div>
      </div>
    </div>
  );
}
