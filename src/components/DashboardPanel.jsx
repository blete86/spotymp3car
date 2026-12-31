import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BarChart3,
  Sparkles,
  Play,
  Disc3,
  ListMusic,
  PackageCheck,
  CarFront,
  Cpu,
  Radio,
  Database,
  TrendingUp,
  Award,
  ArrowUpRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import WrappedModal, { computeWrappedInsights } from './WrappedModal';

function useSpringNumber(targetValue, durationMs = 750) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const end = Number(targetValue) || 0;
    let startTimestamp = null;
    let raf = null;

    const step = (ts) => {
      if (!startTimestamp) startTimestamp = ts;
      const progress = Math.min(1, (ts - startTimestamp) / durationMs);
      // Cubic ease-out physical deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(end * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [targetValue, durationMs]);
  return display;
}

function MagneticWrappedButton({ onClick }) {
  const btnRef = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e) => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (e.clientX - cx) * 0.22;
    const dy = (e.clientY - cy) * 0.28;
    setOffset({ x: Math.max(-14, Math.min(14, dx)), y: Math.max(-10, Math.min(10, dy)) });
  };

  return (
    <button
      ref={btnRef}
      type="button"
      title="Lanzar presentación interactiva a pantalla completa con tu resumen musical SonarSync Wrapped"
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`
      }}
      className="theme-btn-primary px-6 py-4 text-xs sm:text-sm flex items-center gap-2.5 shadow-2xl transition-transform duration-150"
    >
      <Sparkles className="w-4 h-4" />
      <span>Abrir Mi SonarSync Wrapped</span>
      <ArrowUpRight className="w-4 h-4" />
    </button>
  );
}

export default function DashboardPanel({ onNavigate }) {
  const {
    userStats,
    myListsState,
    crateState,
    history,
    quotaStats,
    estimatedDailyQuota,
    totalConfiguredKeys,
    jdOnline,
    storageInfo,
    playSingleTrack
  } = useApp();

  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'rankings' | 'telemetry'
  const [wrappedOpen, setWrappedOpen] = useState(false);

  const insights = useMemo(
    () => computeWrappedInsights({ userStats, myListsState, crateState, history, quotaStats }),
    [userStats, myListsState, crateState, history, quotaStats]
  );

  const animDiscovered = useSpringNumber(insights.discoveredTracksTotal);
  const animMinutes = useSpringNumber(insights.estimatedMinutes);
  const animSaved = useSpringNumber(insights.savedListTracks);
  const animCrate = useSpringNumber(insights.crateTracksCount);
  const animCar = useSpringNumber(insights.carAudioFixed);
  const animKv = useSpringNumber(insights.kvHits);

  // Build 14-day smooth SVG Bezier activity points
  const chartSeries = useMemo(() => {
    const days = [];
    const map = userStats?.dailyActivity || {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const entry = map[key] || { searches: 0, plays: 0, jdSent: 0, carFixed: 0 };
      const total =
        (entry.searches || 0) +
        (entry.plays || 0) * 2 +
        (entry.jdSent || 0) * 2 +
        (entry.carFixed || 0) * 2;
      days.push({
        key,
        label: d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
        value: total
      });
    }
    return days;
  }, [userStats?.dailyActivity]);

  const svgPathData = useMemo(() => {
    const W = 640;
    const H = 150;
    const maxVal = Math.max(5, ...chartSeries.map((d) => d.value));
    const pts = chartSeries.map((d, idx) => ({
      x: (idx / (chartSeries.length - 1)) * W,
      y: H - 18 - (d.value / maxVal) * (H - 38)
    }));

    if (!pts.length) return { line: '', area: '', pts: [] };
    let dStr = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      dStr += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    const areaStr = `${dStr} L ${pts[pts.length - 1].x} ${H} L 0 ${H} Z`;
    return { line: dStr, area: areaStr, pts };
  }, [chartSeries]);

  const formatMb = (bytes) => `${((Number(bytes) || 0) / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="space-y-8 animate-reveal">
      {/* CINEMATIC WRAPPED HERO BANNER WITH PHOTOREALISTIC BACKDROP & MAGNETIC BUTTON */}
      <section
        className="relative rounded-3xl overflow-hidden p-6 sm:p-9 border shadow-2xl"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <img
          src="./wallpapers/02-festival-crowd.webp"
          alt=""
          className="absolute inset-0 w-full h-full object-cover animate-kenburns opacity-45"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(9,8,18,0.92) 0%, rgba(16,12,32,0.78) 55%, rgba(9,8,18,0.88) 100%)'
          }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-white">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold uppercase bg-white/10 backdrop-blur-md">
              <BarChart3 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Centro de Inteligencia Musical · 100% Local (0 Cuota API)</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Tu Dashboard &amp;{' '}
              <span className="accent-gradient-text" style={{ color: 'var(--accent-primary)' }}>
                SonarSync Wrapped
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              Arquetipo actual: <strong>{insights.persona.title}</strong>. Explora tus métricas en tiempo real o lanza la presentación animada con tus artistas, canciones y actividad del año.
            </p>
          </div>

          <div className="shrink-0">
            <MagneticWrappedButton title="Abrir tu historia animada SonarSync Wrapped"
          onClick={() => setWrappedOpen(true)} />
          </div>
        </div>
      </section>

      {/* FLUID OPEN METRICS RIBBON (No boxy AI cards — clean typographic hierarchy with vertical hairlines!) */}
      <section
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6 py-4 border-y"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div>
          <p className="text-[11px] font-mono uppercase opacity-60">Pistas Exploradas</p>
          <p className="text-3xl sm:text-4xl font-extrabold mt-1" style={{ color: 'var(--accent-primary)' }}>
            {animDiscovered}
          </p>
          <p className="text-[11px] opacity-65 mt-0.5">{history.length} sesiones en historial</p>
        </div>

        <div>
          <p className="text-[11px] font-mono uppercase opacity-60">Minutos Musicales</p>
          <p className="text-3xl sm:text-4xl font-extrabold mt-1">{animMinutes}</p>
          <p className="text-[11px] opacity-65 mt-0.5">{insights.totalPlays} reproducciones</p>
        </div>

        <div className="cursor-pointer group" onClick={() => onNavigate?.('mylists')}>
          <p className="text-[11px] font-mono uppercase opacity-60 group-hover:opacity-100">
            En Mis Listas →
          </p>
          <p className="text-3xl sm:text-4xl font-extrabold mt-1" style={{ color: 'var(--accent-secondary)' }}>
            {animSaved}
          </p>
          <p className="text-[11px] opacity-65 mt-0.5">{insights.listsCount} listas activas</p>
        </div>

        <div className="cursor-pointer group" onClick={() => onNavigate?.('crate')}>
          <p className="text-[11px] font-mono uppercase opacity-60 group-hover:opacity-100">
            En Bandejas JD →
          </p>
          <p className="text-3xl sm:text-4xl font-extrabold mt-1">{animCrate}</p>
          <p className="text-[11px] opacity-65 mt-0.5">{insights.crateAlbumsCount} paquetes listos</p>
        </div>

        <div className="cursor-pointer group" onClick={() => onNavigate?.('caraudio')}>
          <p className="text-[11px] font-mono uppercase opacity-60 group-hover:opacity-100">
            CarAudio USB →
          </p>
          <p className="text-3xl sm:text-4xl font-extrabold mt-1">{animCar}</p>
          <p className="text-[11px] opacity-65 mt-0.5">MP3 CBR 44.1 kHz</p>
        </div>

        <div>
          <p className="text-[11px] font-mono uppercase opacity-60">Ahorro Caché KV</p>
          <p className="text-3xl sm:text-4xl font-extrabold mt-1 text-sky-400">{animKv}</p>
          <p className="text-[11px] opacity-65 mt-0.5">0 tokens gastados</p>
        </div>
      </section>

      {/* SLIDING PILL SUB-NAVIGATION */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-full theme-surface gap-1">
          {[
            { id: 'overview', label: 'Pulso & Flujo 14 Días', Icon: TrendingUp },
            { id: 'rankings', label: 'Top Artistas & Canciones', Icon: Award },
            { id: 'telemetry', label: 'Motores, APIs & Memoria', Icon: Cpu }
          ].map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                title={`Ver panel: ${label}`}
                onClick={() => setSubTab(id)}
                className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                  active ? 'theme-btn-primary animate-elastic shadow-md' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          title="Abrir tu historia animada SonarSync Wrapped"
          onClick={() => setWrappedOpen(true)}
          className="px-4 py-2 rounded-full text-xs font-bold theme-elevated flex items-center gap-1.5 hover:scale-105 transition"
          style={{ color: 'var(--accent-primary)' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ver Presentación Wrapped</span>
        </button>
      </div>

      {/* TAB 1: FLUID ACTIVITY CURVE + CONVERSION FUNNEL */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-reveal">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Curva de Actividad Musical (Últimos 14 días)</h3>
              <span className="text-[11px] font-mono opacity-60">Búsquedas · Escuchas · JD · USB</span>
            </div>

            <div className="p-5 rounded-3xl theme-surface">
              <svg viewBox="0 0 640 160" className="w-full h-40 overflow-visible">
                <defs>
                  <linearGradient id="dashAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" style={{ stopColor: 'var(--accent-primary)', stopOpacity: 0.42 }} />
                    <stop offset="100%" style={{ stopColor: 'var(--accent-primary)', stopOpacity: 0.0 }} />
                  </linearGradient>
                </defs>
                {svgPathData.area && <path d={svgPathData.area} fill="url(#dashAreaGrad)" />}
                {svgPathData.line && (
                  <path
                    d={svgPathData.line}
                    fill="none"
                    style={{ stroke: 'var(--accent-primary)' }}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                )}
                {svgPathData.pts.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === svgPathData.pts.length - 1 ? 5 : 3}
                    style={{ fill: 'var(--accent-secondary)' }}
                  />
                ))}
              </svg>
              <div className="flex justify-between text-[10px] font-mono opacity-55 pt-2">
                <span>{chartSeries[0]?.label}</span>
                <span>{chartSeries[7]?.label}</span>
                <span>Hoy ({chartSeries[13]?.label})</span>
              </div>
            </div>
          </div>

          {/* Musical Pipeline Funnel */}
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-base font-extrabold">Flujo de tu Colección</h3>
            <div className="space-y-3.5">
              {[
                {
                  label: '1. Descubiertas en Catálogo / Spotify',
                  val: insights.discoveredTracksTotal,
                  max: Math.max(1, insights.discoveredTracksTotal),
                  Icon: Disc3
                },
                {
                  label: '2. Curadas en Mis Listas Reproducibles',
                  val: insights.savedListTracks,
                  max: Math.max(1, insights.discoveredTracksTotal),
                  Icon: ListMusic
                },
                {
                  label: '3. Preparadas en Bandejas JDownloader',
                  val: insights.crateTracksCount,
                  max: Math.max(1, insights.discoveredTracksTotal),
                  Icon: PackageCheck
                },
                {
                  label: '4. Reparadas para USB Coche (CBR 44.1 kHz)',
                  val: insights.carAudioFixed,
                  max: Math.max(1, insights.discoveredTracksTotal),
                  Icon: CarFront
                }
              ].map((row) => {
                const pct = Math.min(100, Math.max(6, Math.round((row.val / row.max) * 100)));
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold flex items-center gap-2">
                        <row.Icon className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                        {row.label}
                      </span>
                      <span className="font-mono font-bold">{row.val}</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden theme-surface">
                      <div
                        className="h-full rounded-full accent-gradient-bg transition-all duration-700"
                        style={{ width: `${pct}%`, backgroundColor: 'var(--accent-primary)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TOP ARTISTS & TOP SONGS */}
      {subTab === 'rankings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-reveal">
          <div className="space-y-4">
            <h3 className="text-base font-extrabold">Tus Artistas Más Frecuentes</h3>
            {!insights.topArtists.length ? (
              <p className="text-xs opacity-65 py-6">
                Explora álbumes, guarda temas en Mis Listas o reproduce canciones para construir tu ranking real automáticamente.
              </p>
            ) : (
              <div className="space-y-2.5">
                {insights.topArtists.map((art, idx) => (
                  <div
                    key={art.name}
                    className="flex items-center gap-4 p-3 rounded-2xl theme-surface transition hover:translate-x-1"
                  >
                    <span
                      className="w-7 font-mono font-extrabold text-base"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      #{idx + 1}
                    </span>
                    {art.cover ? (
                      <img
                        src={art.cover}
                        alt={art.name}
                        className="w-12 h-12 rounded-full object-cover shrink-0 shadow"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full theme-elevated flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate">{art.name}</p>
                      <p className="text-[11px] font-mono opacity-65">
                        Afinidad acumulada: {Math.round(art.score * 10)} pts
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="text-base font-extrabold">Canciones Destacadas en tu Estudio</h3>
            {!insights.topTracks.length ? (
              <p className="text-xs opacity-65 py-6">
                Tus canciones reproducidas y guardadas aparecerán aquí sin gastar ni un punto de cuota API.
              </p>
            ) : (
              <div className="space-y-2.5">
                {insights.topTracks.map((trk, idx) => (
                  <div
                    key={`${trk.title}-${idx}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl theme-surface transition hover:translate-x-1"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className="w-7 font-mono font-extrabold text-base"
                        style={{ color: 'var(--accent-secondary)' }}
                      >
                        #{idx + 1}
                      </span>
                      {trk.cover ? (
                        <img
                          src={trk.cover}
                          alt={trk.title}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 shadow"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl theme-elevated flex items-center justify-center shrink-0">
                          <Disc3 className="w-5 h-5 opacity-60" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{trk.title}</p>
                        <p className="text-xs opacity-65 truncate">
                          {trk.artist} {trk.plays > 0 ? `· ${trk.plays} escuchas` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => playSingleTrack(trk)}
                      className="p-2.5 rounded-full theme-elevated hover:scale-110 transition shrink-0"
                      style={{ color: 'var(--accent-primary)' }}
                      title="Escuchar ahora"
                    >
                      <Play className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ENGINES, QUOTA & INDEXEDDB HEALTH */}
      {subTab === 'telemetry' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 animate-reveal text-xs">
          <div className="p-5 rounded-3xl theme-surface space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono uppercase opacity-65">Pool APIs YouTube</span>
              <Cpu className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            </div>
            <p className="text-2xl font-extrabold">
              {quotaStats.apiCallsToday} / {totalConfiguredKeys > 0 ? `~${estimatedDailyQuota}` : 'Auto'}
            </p>
            <p className="opacity-70">
              Motor activo: <strong>{quotaStats.activeEngine}</strong> ({quotaStats.activeKeyLabel})
            </p>
          </div>

          <div className="p-5 rounded-3xl theme-surface space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono uppercase opacity-65">JDownloader 2 Local</span>
              <Radio className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-extrabold">
              {jdOnline ? 'Conectado (9666)' : 'En espera / Contenedor'}
            </p>
            <p className="opacity-70">
              {insights.sentPackagesCount} envíos completados desde tu historial.
            </p>
          </div>

          <div className="p-5 rounded-3xl theme-surface space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono uppercase opacity-65">Memoria IndexedDB</span>
              <Database className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
            </div>
            <p className="text-2xl font-extrabold">{formatMb(storageInfo.usageBytes)}</p>
            <p className="opacity-70">
              Persistencia: <strong>{storageInfo.persisted ? 'Blindada' : 'Estándar'}</strong> · Estadísticas Wrapped consumen &lt; 10 KB y 0 tokens.
            </p>
          </div>
        </div>
      )}

      <WrappedModal open={wrappedOpen} onClose={() => setWrappedOpen(false)} />
    </div>
  );
}
