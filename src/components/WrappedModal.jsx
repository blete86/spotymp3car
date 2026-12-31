import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Download,
  Sparkles,
  Volume2,
  Disc3,
  Award,
  CarFront,
  Radio
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const SLIDE_DURATION_MS = 6800;

const SLIDE_PHOTOS = [
  './wallpapers/02-festival-crowd.webp',
  './wallpapers/05-turntable-lab.webp',
  './wallpapers/01-analog-console.webp',
  './wallpapers/04-edm-jogwheel.webp',
  './wallpapers/09-midnight-booth.webp'
];

export function computeWrappedInsights({ userStats, myListsState, crateState, history, quotaStats }) {
  const artistScores = new Map();
  const trackScores = new Map();

  const bumpArtist = (rawArtist, weight = 1, cover = '') => {
    if (!rawArtist) return;
    const names = String(rawArtist)
      .split(/,|&|\bfeat\.?\b|\bft\.?\b/i)
      .map((s) => s.trim())
      .filter((s) => s && s.toLowerCase() !== 'spotify playlist' && s.toLowerCase() !== 'varios artistas');

    for (const name of names) {
      const key = name.toLowerCase();
      const prev = artistScores.get(key) || { name, score: 0, cover: '' };
      artistScores.set(key, {
        name: prev.name,
        score: prev.score + weight,
        cover: prev.cover || cover || ''
      });
    }
  };

  const bumpTrack = (trk, weight = 1) => {
    if (!trk?.title) return;
    const key = `${(trk.artist || '').toLowerCase().trim()}::${trk.title.toLowerCase().trim()}`;
    const prev = trackScores.get(key) || {
      title: trk.title,
      artist: trk.artist || 'Artista',
      cover: trk.cover || '',
      score: 0,
      plays: 0,
      url: trk.url || '',
      videoId: trk.videoId || ''
    };
    trackScores.set(key, {
      ...prev,
      cover: prev.cover || trk.cover || '',
      url: prev.url || trk.url || '',
      videoId: prev.videoId || trk.videoId || '',
      score: prev.score + weight,
      plays: prev.plays + (trk.plays || 0)
    });
  };

  // 1. Plays from local playback telemetry (highest weight)
  for (const item of Object.values(userStats?.trackPlayMap || {})) {
    const p = Number(item.plays) || 1;
    bumpArtist(item.artist, p * 3, item.cover);
    bumpTrack({ ...item, plays: p }, p * 3);
  }

  // 2. Saved tracks in Mis Listas
  let savedListTracks = 0;
  for (const lst of myListsState?.lists || []) {
    for (const trk of lst.tracks || []) {
      savedListTracks += 1;
      bumpArtist(trk.artist, 2, trk.cover);
      bumpTrack(trk, 2);
    }
  }

  // 3. Packages & tracks in Bandejas JD
  let crateTracksCount = 0;
  let crateAlbumsCount = 0;
  for (const cr of crateState?.crates || []) {
    for (const pkg of cr.packages || []) {
      crateAlbumsCount += 1;
      for (const trk of pkg.tracks || []) {
        crateTracksCount += 1;
        bumpArtist(trk.artist, 2, pkg.cover);
        bumpTrack({ ...trk, cover: pkg.cover }, 1.5);
      }
    }
  }

  // 4. History items
  let discoveredTracksTotal = 0;
  let sentPackagesCount = 0;
  for (const h of history || []) {
    discoveredTracksTotal += Number(h.trackCount) || 1;
    if (h.status === 'sent') sentPackagesCount += 1;
    const rawTracks = h.payload?.rawCollection?.tracks || h.payload?.tracks || [];
    for (const rt of rawTracks.slice(0, 40)) {
      bumpArtist(rt.artist, 1, rt.cover || h.cover);
      bumpTrack({ ...rt, cover: rt.cover || h.cover }, 1);
    }
  }

  const topArtists = [...artistScores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const topTracks = [...trackScores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Determine musical persona from hourlyActivity
  const hrs = userStats?.hourlyActivity || new Array(24).fill(0);
  const nightSum = hrs.slice(21, 24).reduce((a, b) => a + b, 0) + hrs.slice(0, 5).reduce((a, b) => a + b, 0);
  const morningSum = hrs.slice(5, 13).reduce((a, b) => a + b, 0);
  const afternoonSum = hrs.slice(13, 21).reduce((a, b) => a + b, 0);

  let persona = {
    title: 'Explorador de Estudio',
    desc: 'Seleccionas discos completos, cuidas las ediciones limpias y preparas cada sesión al detalle.'
  };
  if (nightSum > morningSum && nightSum >= afternoonSum && nightSum > 0) {
    persona = {
      title: 'Productor Nocturno',
      desc: 'Tu pico creativo ocurre de noche: cuando cae el sol es cuando más música descubres y sincronizas.'
    };
  } else if (morningSum >= afternoonSum && morningSum > 0) {
    persona = {
      title: 'Impulso Matinal',
      desc: 'Arrancas el día con ritmo alto, armando listas y preparando descargas desde primera hora.'
    };
  } else if (afternoonSum > 0) {
    persona = {
      title: 'Curador de Ruta & Tarde',
      desc: 'Las tardes son tu territorio para descubrir playlists, organizar bandejas y preparar el USB del coche.'
    };
  }

  const estimatedMinutes =
    Math.round(userStats?.totalMinutesListened || 0) ||
    Math.round((discoveredTracksTotal * 3.4) / 2);

  return {
    hasRealData: topArtists.length > 0 || topTracks.length > 0 || discoveredTracksTotal > 0,
    discoveredTracksTotal: Math.max(discoveredTracksTotal, savedListTracks + crateTracksCount),
    estimatedMinutes,
    totalPlays: userStats?.totalPlays || 0,
    savedListTracks,
    listsCount: myListsState?.lists?.length || 1,
    crateTracksCount,
    crateAlbumsCount,
    sentPackagesCount,
    carAudioFixed: userStats?.carAudioFixedCount || 0,
    kvHits: quotaStats?.cacheHits || 0,
    topArtists,
    topTracks,
    persona
  };
}

const DEMO_INSIGHTS = {
  hasRealData: true,
  discoveredTracksTotal: 428,
  estimatedMinutes: 1460,
  totalPlays: 84,
  savedListTracks: 62,
  listsCount: 4,
  crateTracksCount: 145,
  crateAlbumsCount: 12,
  sentPackagesCount: 18,
  carAudioFixed: 36,
  kvHits: 94,
  persona: {
    title: 'Productor Nocturno & Ruta Hi-Fi',
    desc: 'Combinas sesiones nocturnas descubriendo playlists con ediciones limpias listas para JDownloader y el USB del coche.'
  },
  topArtists: [
    { name: 'Carín León', score: 42, cover: '' },
    { name: 'Daft Punk', score: 35, cover: '' },
    { name: 'Daviles de Novelda', score: 27, cover: '' },
    { name: 'Pink Floyd', score: 23, cover: '' },
    { name: 'Grupo Frontera', score: 19, cover: '' }
  ],
  topTracks: [
    { title: 'QUE VUELVAS', artist: 'Grupo Frontera, Carín León', plays: 16, score: 48 },
    { title: 'Digital Love', artist: 'Daft Punk', plays: 14, score: 41 },
    { title: 'Primera Cita', artist: 'Carín León', plays: 11, score: 33 },
    { title: 'Flamenco y Bachata', artist: 'Daviles de Novelda', plays: 9, score: 27 },
    { title: 'Time', artist: 'Pink Floyd', plays: 8, score: 24 }
  ]
};

export default function WrappedModal({ open, onClose }) {
  const {
    userStats,
    myListsState,
    crateState,
    history,
    quotaStats,
    playSingleTrack,
    showToast
  } = useApp();

  const realInsights = useMemo(
    () => computeWrappedInsights({ userStats, myListsState, crateState, history, quotaStats }),
    [userStats, myListsState, crateState, history, quotaStats]
  );

  const [useDemo, setUseDemo] = useState(false);
  const data = !realInsights.hasRealData || useDemo ? DEMO_INSIGHTS : realInsights;

  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const totalSlides = 5;

  useEffect(() => {
    if (open) {
      setSlideIdx(0);
      setProgressPct(0);
      setPaused(false);
      setUseDemo(!realInsights.hasRealData);
    }
  }, [open, realInsights.hasRealData]);

  // Story Auto-Advance Timer
  useEffect(() => {
    if (!open || paused) return;
    const stepMs = 50;
    const increment = (stepMs / SLIDE_DURATION_MS) * 100;

    const timer = setInterval(() => {
      setProgressPct((prev) => {
        if (prev + increment >= 100) {
          setSlideIdx((s) => {
            if (s < totalSlides - 1) return s + 1;
            setPaused(true);
            return s;
          });
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);

    return () => clearInterval(timer);
  }, [open, paused, slideIdx]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        setProgressPct(0);
        setSlideIdx((s) => Math.min(totalSlides - 1, s + 1));
      }
      if (e.key === 'ArrowLeft') {
        setProgressPct(0);
        setSlideIdx((s) => Math.max(0, s - 1));
      }
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const goPrev = () => {
    setProgressPct(0);
    setSlideIdx((s) => Math.max(0, s - 1));
  };

  const goNext = () => {
    setProgressPct(0);
    setSlideIdx((s) => Math.min(totalSlides - 1, s + 1));
  };

  const handlePlayTopTrack = () => {
    const top = data.topTracks?.[0];
    if (!top) return;
    playSingleTrack(top);
    showToast(`Reproduciendo tu #1: ${top.title}`, 'info');
  };

  // Client-side Canvas Poster Export (1080x1350 PNG)
  const handleDownloadWrappedPoster = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');

    const rootStyle = getComputedStyle(document.documentElement);
    const accent1 = rootStyle.getPropertyValue('--accent-primary').trim() || '#FF1E8A';
    const accent2 = rootStyle.getPropertyValue('--accent-secondary').trim() || '#00E5FF';

    // Deep studio gradient background
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#0B0914');
    grad.addColorStop(0.5, '#161129');
    grad.addColorStop(1, '#090D16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Accent glow circles
    const rad1 = ctx.createRadialGradient(880, 180, 20, 880, 180, 460);
    rad1.addColorStop(0, accent1 + '66');
    rad1.addColorStop(1, 'transparent');
    ctx.fillStyle = rad1;
    ctx.fillRect(0, 0, 1080, 1350);

    const rad2 = ctx.createRadialGradient(160, 1180, 20, 160, 1180, 460);
    rad2.addColorStop(0, accent2 + '55');
    rad2.addColorStop(1, 'transparent');
    ctx.fillStyle = rad2;
    ctx.fillRect(0, 0, 1080, 1350);

    // Header
    ctx.fillStyle = accent1;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('SONARSYNC WRAPPED · 2026', 84, 110);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 68px sans-serif';
    ctx.fillText(data.persona.title, 84, 195);

    // Stats strip
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(84, 245, 912, 150, 28);
    ctx.fill();

    const statsCols = [
      { label: 'PISTAS EXPLORADAS', val: String(data.discoveredTracksTotal) },
      { label: 'MINUTOS MÚSICA', val: String(data.estimatedMinutes) },
      { label: 'EN BANDEJAS JD', val: String(data.crateTracksCount) },
      { label: 'USB AUTO MP3', val: String(data.carAudioFixed) }
    ];
    statsCols.forEach((st, i) => {
      const x = 124 + i * 222;
      ctx.fillStyle = accent2;
      ctx.font = '800 44px sans-serif';
      ctx.fillText(st.val, x, 315);
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(st.label, x, 355);
    });

    // Top Artists & Top Songs Columns
    ctx.fillStyle = accent1;
    ctx.font = 'bold 26px monospace';
    ctx.fillText('TOP ARTISTAS', 84, 475);
    ctx.fillText('TOP CANCIONES', 560, 475);

    (data.topArtists || []).slice(0, 5).forEach((art, idx) => {
      const y = 550 + idx * 115;
      ctx.fillStyle = accent1;
      ctx.font = '800 38px monospace';
      ctx.fillText(`#${idx + 1}`, 84, y);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(String(art.name).slice(0, 20), 155, y);
    });

    (data.topTracks || []).slice(0, 5).forEach((trk, idx) => {
      const y = 540 + idx * 115;
      ctx.fillStyle = accent2;
      ctx.font = '800 34px monospace';
      ctx.fillText(`#${idx + 1}`, 560, y);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(String(trk.title).slice(0, 22), 625, y);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '22px sans-serif';
      ctx.fillText(String(trk.artist).slice(0, 26), 625, y + 32);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '22px monospace';
    ctx.fillText('SonarSync · Audio Dispatch, Player & CarAudio USB', 84, 1275);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SonarSync_Wrapped_2026.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Tarjeta SonarSync Wrapped descargada en PNG', 'success');
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-xl flex items-center justify-center p-0 sm:p-4">
      <div className="relative w-full h-full sm:h-[88vh] sm:max-w-[460px] sm:rounded-[36px] overflow-hidden shadow-2xl border border-white/15 flex flex-col justify-between select-none bg-black text-white">
        {/* Photorealistic Ken-Burns Animated Slide Background */}
        <img
          key={`bg-${slideIdx}`}
          src={SLIDE_PHOTOS[slideIdx % SLIDE_PHOTOS.length]}
          alt=""
          className="absolute inset-0 w-full h-full object-cover animate-kenburns opacity-60"
        />

        {/* Dynamic Atmospheric Gradient Vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,6,14,0.72) 0%, rgba(10,9,20,0.48) 38%, rgba(7,6,14,0.94) 100%)'
          }}
        />
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl pointer-events-none animate-glow-pulse"
          style={{ backgroundColor: 'var(--accent-primary)', opacity: 0.35 }}
        />

        {/* TOP BAR: Segmented Story Progress + Controls */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: totalSlides }).map((_, idx) => {
              const fill = idx < slideIdx ? 100 : idx === slideIdx ? progressPct : 0;
              return (
                <button
                  key={idx}
                  type="button"
                  title={`Ir al capítulo ${idx + 1} del Wrapped`}
                  onClick={() => {
                    setSlideIdx(idx);
                    setProgressPct(0);
                  }}
                  className="h-1.5 rounded-full bg-white/25 overflow-hidden"
                >
                  <div
                    className="h-full rounded-full accent-gradient-bg transition-all duration-75"
                    style={{
                      width: `${fill}%`,
                      backgroundColor: 'var(--accent-primary)'
                    }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase backdrop-blur-md bg-white/10"
                style={{ color: 'var(--accent-primary)' }}
              >
                SonarSync Wrapped
              </span>
              {!realInsights.hasRealData && (
                <span className="text-[10px] font-mono opacity-75">Vista Demo</span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {realInsights.hasRealData && (
                <button
                  type="button"
                  onClick={() => setUseDemo((d) => !d)}
                  className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-white/10 hover:bg-white/20 transition"
                  title="Alternar entre tus datos reales y vista demo"
                >
                  {useDemo ? 'Ver Mis Datos' : 'Demo'}
                </button>
              )}

              {data.topTracks?.[0] && (
                <button
                  type="button"
                  onClick={handlePlayTopTrack}
                  title="Sonar tu canción #1 de fondo"
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
                >
                  <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                title={paused ? 'Reanudar historia' : 'Pausar historia'}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={onClose}
                title="Cerrar Wrapped"
                className="p-2 rounded-full bg-white/10 hover:bg-white/25 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* CENTER STORY CONTENT */}
        <div key={`slide-${slideIdx}-${useDemo}`} className="relative z-20 px-6 py-4 flex-1 flex flex-col justify-center">
          {slideIdx === 0 && (
            <div className="space-y-5 animate-stagger-up">
              <p className="text-xs font-mono uppercase tracking-[0.22em] opacity-80">
                CAPÍTULO 01 · TU PULSO MUSICAL
              </p>
              <h2 className="text-4xl sm:text-5xl font-extrabold leading-tight">
                Este año tu sonido no tuvo pausas.
              </h2>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-4 rounded-3xl backdrop-blur-md bg-white/10 border border-white/10">
                  <p className="text-3xl font-extrabold" style={{ color: 'var(--accent-primary)' }}>
                    {data.discoveredTracksTotal}
                  </p>
                  <p className="text-[11px] opacity-80 mt-1">Canciones descubiertas y procesadas</p>
                </div>
                <div className="p-4 rounded-3xl backdrop-blur-md bg-white/10 border border-white/10">
                  <p className="text-3xl font-extrabold" style={{ color: 'var(--accent-secondary)' }}>
                    {data.estimatedMinutes}
                  </p>
                  <p className="text-[11px] opacity-80 mt-1">Minutos de música en tu universo</p>
                </div>
              </div>
              <div className="p-4 rounded-3xl backdrop-blur-md bg-white/10 border border-white/15 space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono uppercase" style={{ color: 'var(--accent-primary)' }}>
                  <Sparkles className="w-4 h-4" />
                  <span>Tu Arquetipo Musical</span>
                </div>
                <p className="text-xl font-extrabold">{data.persona.title}</p>
                <p className="text-xs opacity-80 leading-relaxed">{data.persona.desc}</p>
              </div>
            </div>
          )}

          {slideIdx === 1 && (
            <div className="space-y-4 animate-stagger-up">
              <p className="text-xs font-mono uppercase tracking-[0.22em] opacity-80">
                CAPÍTULO 02 · TUS ARTISTAS CLAVE
              </p>
              <h2 className="text-3xl font-extrabold leading-tight">
                Las voces que dominaron tus sesiones
              </h2>

              <div className="space-y-2.5 pt-2">
                {(data.topArtists.length ? data.topArtists : DEMO_INSIGHTS.topArtists).map((art, i) => (
                  <div
                    key={art.name}
                    style={{ animationDelay: `${i * 75}ms` }}
                    className="animate-stagger-up flex items-center gap-3.5 p-2.5 rounded-2xl backdrop-blur-md bg-white/10 border border-white/10"
                  >
                    <span
                      className="w-7 text-center font-mono font-extrabold text-base"
                      style={{ color: i === 0 ? 'var(--accent-primary)' : 'var(--accent-secondary)' }}
                    >
                      #{i + 1}
                    </span>
                    {art.cover ? (
                      <img
                        src={art.cover}
                        alt={art.name}
                        className="w-12 h-12 rounded-full object-cover shrink-0 border border-white/20"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-sm truncate">{art.name}</p>
                      <p className="text-[11px] opacity-70 font-mono">
                        Índice de afinidad · {Math.round(art.score * 10)} pts
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {slideIdx === 2 && (
            <div className="space-y-4 animate-stagger-up">
              <p className="text-xs font-mono uppercase tracking-[0.22em] opacity-80">
                CAPÍTULO 03 · HIMNOS EN BUCLE
              </p>
              <h2 className="text-3xl font-extrabold leading-tight">
                Canciones que siempre vuelven a sonar
              </h2>

              <div className="space-y-2.5 pt-2">
                {(data.topTracks.length ? data.topTracks : DEMO_INSIGHTS.topTracks).map((trk, i) => (
                  <div
                    key={`${trk.title}-${i}`}
                    style={{ animationDelay: `${i * 75}ms` }}
                    className="animate-stagger-up flex items-center justify-between gap-3 p-2.5 rounded-2xl backdrop-blur-md bg-white/10 border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-6 text-center font-mono font-extrabold text-sm"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        #{i + 1}
                      </span>
                      {trk.cover ? (
                        <img
                          src={trk.cover}
                          alt={trk.title}
                          className="w-11 h-11 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                          <Disc3 className="w-5 h-5 opacity-80" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-xs sm:text-sm truncate">{trk.title}</p>
                        <p className="text-[11px] opacity-70 truncate">{trk.artist}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => playSingleTrack(trk)}
                      className="p-2 rounded-full bg-white/15 hover:bg-white/25 shrink-0"
                      title="Reproducir pista"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" style={{ color: 'var(--accent-primary)' }} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {slideIdx === 3 && (
            <div className="space-y-5 animate-stagger-up">
              <p className="text-xs font-mono uppercase tracking-[0.22em] opacity-80">
                CAPÍTULO 04 · ESTUDIO, JD &amp; COCHE
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Del streaming directo a tu colección y a la carretera.
              </h2>

              <div className="space-y-3 pt-1">
                <div className="p-4 rounded-3xl backdrop-blur-md bg-white/10 border border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-xs opacity-75">Sincronización JDownloader</p>
                    <p className="text-2xl font-extrabold mt-0.5">
                      {data.crateTracksCount} pistas · {data.crateAlbumsCount} paquetes
                    </p>
                  </div>
                  <Disc3 className="w-8 h-8 opacity-80" style={{ color: 'var(--accent-primary)' }} />
                </div>

                <div className="p-4 rounded-3xl backdrop-blur-md bg-white/10 border border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-xs opacity-75">Normalizadas para CarAudio USB</p>
                    <p className="text-2xl font-extrabold mt-0.5">
                      {data.carAudioFixed} MP3 CBR 44.1 kHz
                    </p>
                  </div>
                  <CarFront className="w-8 h-8 opacity-80" style={{ color: 'var(--accent-secondary)' }} />
                </div>

                <div className="p-4 rounded-3xl backdrop-blur-md bg-white/10 border border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-xs opacity-75">Cuota ahorrada con Caché KV</p>
                    <p className="text-2xl font-extrabold mt-0.5">{data.kvHits} búsquedas instantáneas</p>
                  </div>
                  <Radio className="w-8 h-8 text-sky-400" />
                </div>
              </div>
            </div>
          )}

          {slideIdx === 4 && (
            <div className="space-y-4 animate-stagger-up">
              <div className="p-5 rounded-3xl backdrop-blur-xl bg-black/55 border border-white/20 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-widest" style={{ color: 'var(--accent-primary)' }}>
                    SONARSYNC WRAPPED 2026
                  </span>
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
                </div>

                <div>
                  <h3 className="text-2xl font-extrabold">{data.persona.title}</h3>
                  <p className="text-xs opacity-75 mt-0.5">
                    {data.discoveredTracksTotal} canciones · {data.estimatedMinutes} min · {data.listsCount} listas propias
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                  <div>
                    <p className="text-[10px] font-mono uppercase opacity-60 mb-1">TOP ARTISTAS</p>
                    {(data.topArtists.length ? data.topArtists : DEMO_INSIGHTS.topArtists)
                      .slice(0, 3)
                      .map((a, idx) => (
                        <p key={a.name} className="font-bold truncate py-0.5">
                          {idx + 1}. {a.name}
                        </p>
                      ))}
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase opacity-60 mb-1">TOP PISTAS</p>
                    {(data.topTracks.length ? data.topTracks : DEMO_INSIGHTS.topTracks)
                      .slice(0, 3)
                      .map((t, idx) => (
                        <p key={t.title} className="font-bold truncate py-0.5">
                          {idx + 1}. {t.title}
                        </p>
                      ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                title="Generar y descargar tu póster resumen SonarSync Wrapped en imagen PNG de alta resolución"
                onClick={handleDownloadWrappedPoster}
                className="theme-btn-primary w-full py-3.5 text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl"
              >
                <Download className="w-4 h-4" />
                <span>Descargar Mi Tarjeta Wrapped (.PNG)</span>
              </button>
            </div>
          )}
        </div>

        {/* BOTTOM NAVIGATION ARROWS */}
        <div className="relative z-20 px-5 pb-5 flex items-center justify-between text-xs">
          <button
            type="button"
            title="Volver a la diapositiva anterior"
            onClick={goPrev}
            disabled={slideIdx === 0}
            className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center gap-1 transition"
          >
            <ChevronLeft className="w-4 h-4" /> Anterior
          </button>

          <span className="font-mono text-[11px] opacity-65">
            {slideIdx + 1} / {totalSlides}
          </span>

          {slideIdx < totalSlides - 1 ? (
            <button
              type="button"
              title="Avanzar a la siguiente diapositiva"
              onClick={goNext}
              className="px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 font-bold flex items-center gap-1 transition"
            >
              Siguiente <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              title="Cerrar presentación Wrapped"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white/20 hover:bg-white/30 font-bold transition"
            >
              Finalizar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
