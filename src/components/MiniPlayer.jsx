import React, { useEffect, useRef, useState } from 'react';
import {
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Square,
  Repeat,
  ListEnd,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Disc3,
  Heart,
  Zap
} from 'lucide-react';
import { useApp } from '../context/AppContext';

function formatTimeSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

export default function MiniPlayer() {
  const {
    playerQueue,
    playerIndex,
    isPlaying,
    setIsPlaying,
    autoAdvance,
    setAutoAdvance,
    loopQueue,
    setLoopQueue,
    playNext,
    playPrev,
    prefetchNextTrack,
    stopPlayback,
    addListeningMinutes,
    isFavoriteTrack,
    toggleFavoriteTrack,
    navigateSection
  } = useApp();

  const [showVideo, setShowVideo] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [preloadedNextTitle, setPreloadedNextTitle] = useState('');

  const ytPlayerRef = useRef(null);
  const preloadPlayerRef = useRef(null);
  const prefetchedForIndexRef = useRef(-1);

  const containerId = 'sonarsync-yt-deck-iframe';
  const preloadContainerId = 'sonarsync-yt-preload-iframe';

  const currentTrack =
    playerIndex >= 0 && playerIndex < playerQueue.length ? playerQueue[playerIndex] : null;

  const autoAdvanceRef = useRef(autoAdvance);
  const playNextRef = useRef(playNext);
  const prefetchNextRef = useRef(prefetchNextTrack);
  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
    playNextRef.current = playNext;
    prefetchNextRef.current = prefetchNextTrack;
  }, [autoAdvance, playNext, prefetchNextTrack]);

  // Load YouTube IFrame API script once
  useEffect(() => {
    if (window.YT && window.YT.Player) return;
    if (!document.getElementById('yt-iframe-api-script')) {
      const tag = document.createElement('script');
      tag.id = 'yt-iframe-api-script';
      tag.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(tag);
    }
  }, []);

  // Warm-cue a videoId inside a hidden secondary YouTube IFrame so manifest & connection are pre-warmed
  const cueInHiddenPreloader = (nextVideoId) => {
    if (!nextVideoId || !window.YT || !window.YT.Player) return;
    try {
      if (preloadPlayerRef.current && typeof preloadPlayerRef.current.cueVideoById === 'function') {
        preloadPlayerRef.current.cueVideoById(nextVideoId);
        return;
      }
      if (document.getElementById(preloadContainerId)) {
        preloadPlayerRef.current = new window.YT.Player(preloadContainerId, {
          height: '90',
          width: '160',
          videoId: nextVideoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            mute: 1,
            playsinline: 1,
            rel: 0
          },
          events: {
            onReady: (e) => {
              try {
                e.target.mute?.();
                e.target.cueVideoById?.(nextVideoId);
              } catch {}
            }
          }
        });
      }
    } catch {}
  };

  // Destroy YT players cleanly when stopped (`currentTrack === null`)
  useEffect(() => {
    if (!currentTrack) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.stopVideo?.();
          ytPlayerRef.current.destroy?.();
        } catch {}
        ytPlayerRef.current = null;
      }
      if (preloadPlayerRef.current) {
        try {
          preloadPlayerRef.current.stopVideo?.();
          preloadPlayerRef.current.destroy?.();
        } catch {}
        preloadPlayerRef.current = null;
      }
      prefetchedForIndexRef.current = -1;
      setPreloadedNextTitle('');
      setCurrentTime(0);
      setDuration(0);
      setShowVideo(false);
      return;
    }

    let cancelled = false;
    setCurrentTime(0);
    setPreloadedNextTitle('');
    prefetchedForIndexRef.current = -1;

    const initOrLoad = () => {
      if (cancelled) return;
      if (ytPlayerRef.current && typeof ytPlayerRef.current.loadVideoById === 'function') {
        ytPlayerRef.current.loadVideoById(currentTrack.videoId);
        return;
      }
      if (window.YT && window.YT.Player && document.getElementById(containerId)) {
        ytPlayerRef.current = new window.YT.Player(containerId, {
          height: '180',
          width: '320',
          videoId: currentTrack.videoId,
          playerVars: {
            autoplay: 1,
            playsinline: 1,
            rel: 0
          },
          events: {
            onReady: (e) => {
              e.target.playVideo();
              setIsPlaying(true);
              const d = e.target.getDuration?.() || 0;
              if (d > 0) setDuration(d);
            },
            onStateChange: (e) => {
              if (e.data === 1) {
                setIsPlaying(true);
                const d = e.target.getDuration?.() || 0;
                if (d > 0) setDuration(d);
              }
              if (e.data === 2) setIsPlaying(false);
              if (e.data === 0) {
                if (autoAdvanceRef.current) {
                  playNextRef.current();
                } else {
                  setIsPlaying(false);
                }
              }
            }
          }
        });
      } else {
        setTimeout(initOrLoad, 200);
      }
    };

    initOrLoad();
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.videoId, currentTrack, setIsPlaying]);

  // Poll playback progress every 350ms + trigger 10-SECOND LOOKAHEAD PRELOAD!
  useEffect(() => {
    if (!currentTrack) return;
    const timer = setInterval(async () => {
      if (isSeeking) return;
      const p = ytPlayerRef.current;
      if (p && typeof p.getCurrentTime === 'function') {
        try {
          const cur = p.getCurrentTime() || 0;
          const dur =
            p.getDuration?.() || (currentTrack.durationMs ? currentTrack.durationMs / 1000 : 0);
          setCurrentTime(cur);
          if (dur > 0) setDuration(dur);

          // 10-Second Lookahead Prefetch & Hidden Warm Buffer
          if (
            autoAdvanceRef.current &&
            dur > 14 &&
            cur > 0 &&
            dur - cur <= 10.5 &&
            prefetchedForIndexRef.current !== playerIndex
          ) {
            prefetchedForIndexRef.current = playerIndex;
            const res = await prefetchNextRef.current?.();
            if (res?.track?.videoId) {
              setPreloadedNextTitle(res.track.title || 'Siguiente pista');
              cueInHiddenPreloader(res.track.videoId);
            }
          }
        } catch {}
      }
    }, 350);
    return () => clearInterval(timer);
  }, [currentTrack, isSeeking, playerIndex]);

  // Zero-API local listening time accumulator (+0.25 min every 15s while actually playing)
  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    const t = setInterval(() => {
      addListeningMinutes(0.25);
    }, 15000);
    return () => clearInterval(t);
  }, [currentTrack, isPlaying, addListeningMinutes]);

  if (!currentTrack) {
    return null;
  }

  const togglePlayPause = () => {
    const p = ytPlayerRef.current;
    if (p && typeof p.getPlayerState === 'function') {
      const st = p.getPlayerState();
      if (st === 1) {
        p.pauseVideo();
        setIsPlaying(false);
      } else {
        p.playVideo();
        setIsPlaying(true);
      }
    }
  };

  const handleStopAll = () => {
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.stopVideo?.();
        ytPlayerRef.current.destroy?.();
      } catch {}
      ytPlayerRef.current = null;
    }
    if (preloadPlayerRef.current) {
      try {
        preloadPlayerRef.current.stopVideo?.();
        preloadPlayerRef.current.destroy?.();
      } catch {}
      preloadPlayerRef.current = null;
    }
    stopPlayback();
  };

  const effectiveDuration =
    duration > 0 ? duration : currentTrack.durationMs ? currentTrack.durationMs / 1000 : 100;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  const handleSeekChange = (e) => {
    const val = Number(e.target.value);
    setIsSeeking(true);
    setCurrentTime(val);
  };

  const handleSeekCommit = (e) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    setIsSeeking(false);
    if (ytPlayerRef.current && typeof ytPlayerRef.current.seekTo === 'function') {
      ytPlayerRef.current.seekTo(val, true);
    }
  };

  return (
    <>
      {/* Hidden 1x1 Warm-Buffer IFrame for 10s Lookahead Preloading */}
      <div className="fixed -left-[9999px] bottom-0 w-1 h-1 opacity-0 pointer-events-none overflow-hidden">
        <div id={preloadContainerId} />
      </div>

      {/* Expandable Floating Video Window */}
      <div
        className={`fixed right-4 bottom-24 z-40 rounded-2xl overflow-hidden shadow-2xl border transition-all duration-300 ${
          showVideo
            ? 'w-72 sm:w-80 aspect-video opacity-100 pointer-events-auto'
            : 'w-1 h-1 opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: '#000',
          borderColor: 'var(--accent-primary)'
        }}
      >
        <div id={containerId} className="w-full h-full" />
      </div>

      {/* PLAYBACK CONTROL DECK */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-2xl px-3 sm:px-6 py-2.5 flex flex-col gap-1.5 animate-reveal"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-primary) 92%, transparent)',
          borderColor: 'var(--border-color)'
        }}
      >
        {/* Top Interactive Song Progress / Seek Bar + Preloaded Next Indicator */}
        <div className="max-w-5xl w-full mx-auto flex items-center gap-2.5 text-[11px] font-mono">
          <span className="w-10 text-right opacity-75">{formatTimeSec(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.round(effectiveDuration))}
            value={Math.min(Math.round(effectiveDuration), Math.round(currentTime))}
            onChange={handleSeekChange}
            onMouseUp={handleSeekCommit}
            onTouchEnd={handleSeekCommit}
            className="sonar-range flex-1"
            style={{
              background: `linear-gradient(90deg, var(--accent-primary) ${pct}%, var(--accent-secondary) ${pct}%, rgba(148,163,184,0.22) ${pct}%)`
            }}
          />
          <span className="w-10 opacity-75">{formatTimeSec(effectiveDuration)}</span>

          {preloadedNextTitle && (
            <span
              title={`Precargada lista para sonar sin espera: ${preloadedNextTitle}`}
              className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/15 text-emerald-400 max-w-[190px] truncate animate-reveal"
            >
              <Zap className="w-3 h-3 shrink-0 fill-current" />
              <span className="truncate">Lista: {preloadedNextTitle}</span>
            </span>
          )}
        </div>

        {/* Bottom Controls Row */}
        <div className="flex items-center justify-between gap-3">
          <div
            onClick={() => navigateSection('playing', true)}
            title="Ver cola completa en la sección Reproducción"
            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer hover:opacity-90 transition"
          >
            {currentTrack.cover ? (
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className={`w-11 h-11 rounded-xl object-cover shrink-0 shadow-md ${
                  isPlaying ? 'ring-2' : ''
                }`}
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              />
            ) : (
              <div className="w-11 h-11 rounded-xl theme-surface flex items-center justify-center shrink-0">
                <Disc3
                  className={`w-5 h-5 ${isPlaying ? 'animate-spin' : 'opacity-60'}`}
                  style={{ animationDuration: '5s', color: 'var(--accent-primary)' }}
                />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold truncate">{currentTrack.title}</p>
              <p className="text-[11px] opacity-70 truncate">
                {currentTrack.artist || 'Reproduciendo'} •{' '}
                <span className="font-mono">
                  {playerIndex + 1}/{playerQueue.length}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleFavoriteTrack(currentTrack)}
            title={isFavoriteTrack(currentTrack) ? 'Quitar de Favoritas' : 'Añadir directo a Favoritas'}
            className="p-2 rounded-full theme-surface hover:scale-110 transition shrink-0"
          >
            <Heart
              className={`w-4 h-4 ${
                isFavoriteTrack(currentTrack) ? 'fill-current text-rose-500 animate-liquid' : 'opacity-70'
              }`}
              style={isFavoriteTrack(currentTrack) ? { color: 'var(--accent-primary)' } : undefined}
            />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                // If at track #1 without loop, or >4s into track on first click, allow instant 0-quota jump to previous track or restart!
                const canGoBackTrack = playerIndex > 0 || (loopQueue && playerQueue.length > 1);
                if (!canGoBackTrack) {
                  if (ytPlayerRef.current && typeof ytPlayerRef.current.seekTo === 'function') {
                    ytPlayerRef.current.seekTo(0, true);
                    setCurrentTime(0);
                  }
                  return;
                }
                playPrev();
              }}
              title={
                playerIndex > 0
                  ? `Canción anterior: ${playerQueue[playerIndex - 1]?.title || ''} (Instantánea · 0 cuota API)`
                  : loopQueue && playerQueue.length > 1
                  ? `Ir a la última pista: ${playerQueue[playerQueue.length - 1]?.title || ''} (0 cuota API)`
                  : 'Reiniciar canción desde 0:00 (0 cuota API)'
              }
              className="px-2.5 py-2 rounded-full theme-surface hover:scale-105 active:scale-95 transition flex items-center gap-1"
            >
              <SkipBack className="w-4 h-4" />
              <span className="hidden lg:inline text-[11px] font-bold">Anterior</span>
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              title={isPlaying ? 'Pausar' : 'Reproducir'}
              className="theme-btn-primary w-10 h-10 rounded-full flex items-center justify-center shadow-lg"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleStopAll}
              title="Detener reproducción y cerrar cuadro de mandos (conserva la lista en Reproducción)"
              className="p-2.5 rounded-full bg-red-500/15 text-red-400 hover:bg-red-500 hover:text-white transition"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              type="button"
              onClick={playNext}
              disabled={!loopQueue && playerIndex >= playerQueue.length - 1}
              title={
                playerIndex < playerQueue.length - 1
                  ? `Siguiente canción: ${playerQueue[playerIndex + 1]?.title || ''}`
                  : loopQueue
                  ? `Volver a #1: ${playerQueue[0]?.title || ''}`
                  : 'Fin de la cola'
              }
              className="px-2.5 py-2 rounded-full theme-surface disabled:opacity-35 hover:scale-105 active:scale-95 transition flex items-center gap-1"
            >
              <span className="hidden lg:inline text-[11px] font-bold">Siguiente</span>
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-1">
            <button
              type="button"
              onClick={() => setAutoAdvance((a) => !a)}
              title={
                autoAdvance
                  ? 'Reproducción continua ACTIVA (precarga automática 10 s antes de terminar)'
                  : 'Reproducción única: se detiene al terminar esta canción'
              }
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 transition ${
                autoAdvance ? 'theme-elevated ring-1' : 'theme-surface opacity-60 hover:opacity-100'
              }`}
              style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            >
              <ListEnd className="w-3.5 h-3.5" style={autoAdvance ? { color: 'var(--accent-primary)' } : undefined} />
              <span className="hidden md:inline">
                {autoAdvance ? 'Auto-Siguiente' : '1 Canción'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLoopQueue((l) => !l)}
              title="Repetir cola al terminar"
              className={`p-2 rounded-full transition hidden sm:flex ${
                loopQueue ? 'theme-elevated ring-1' : 'theme-surface opacity-55 hover:opacity-100'
              }`}
              style={{ '--tw-ring-color': 'var(--accent-primary)' }}
            >
              <Repeat className="w-3.5 h-3.5" style={loopQueue ? { color: 'var(--accent-primary)' } : undefined} />
            </button>

            <button
              type="button"
              onClick={() => setShowVideo((v) => !v)}
              title={showVideo ? 'Ocultar vídeo' : 'Mostrar vídeo'}
              className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold theme-surface flex items-center gap-1"
            >
              <span className="hidden sm:inline">Vídeo</span>
              {showVideo ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>

            <a
              href={`https://www.youtube.com/watch?v=${currentTrack.videoId}`}
              target="_blank"
              rel="noreferrer"
              title="Abrir en YouTube"
              className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100 hidden sm:flex"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
