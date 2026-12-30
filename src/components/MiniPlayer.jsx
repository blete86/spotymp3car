import React, { useEffect, useRef, useState } from 'react';
import {
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Repeat,
  ListEnd,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Disc3,
  Radio
} from 'lucide-react';
import { useApp } from '../context/AppContext';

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
    playPrev
  } = useApp();

  const [showVideo, setShowVideo] = useState(false);
  const ytPlayerRef = useRef(null);
  const containerId = 'sonarsync-yt-deck-iframe';

  const currentTrack =
    playerIndex >= 0 && playerIndex < playerQueue.length ? playerQueue[playerIndex] : null;

  const autoAdvanceRef = useRef(autoAdvance);
  const playNextRef = useRef(playNext);
  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
    playNextRef.current = playNext;
  }, [autoAdvance, playNext]);

  // Load YouTube IFrame API once so we get genuine track-ended auto-next events!
  useEffect(() => {
    if (window.YT && window.YT.Player) return;
    if (!document.getElementById('yt-iframe-api-script')) {
      const tag = document.createElement('script');
      tag.id = 'yt-iframe-api-script';
      tag.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(tag);
    }
  }, []);

  // Create or load videoId in YT.Player whenever currentTrack.videoId changes
  useEffect(() => {
    if (!currentTrack?.videoId) return;

    let cancelled = false;

    const initOrLoad = () => {
      if (cancelled) return;
      if (ytPlayerRef.current && typeof ytPlayerRef.current.loadVideoById === 'function') {
        ytPlayerRef.current.loadVideoById(currentTrack.videoId);
        return;
      }
      if (window.YT && window.YT.Player) {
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
            },
            onStateChange: (e) => {
              // YT.PlayerState.ENDED === 0, PLAYING === 1, PAUSED === 2
              if (e.data === 1) setIsPlaying(true);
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
        setTimeout(initOrLoad, 250);
      }
    };

    initOrLoad();
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.videoId, setIsPlaying]);

  const togglePlayPause = () => {
    if (!currentTrack) return;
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

  return (
    <>
      {/* Expandable Floating Video Preview Window (keeps playing even when hidden!) */}
      <div
        className={`fixed right-4 bottom-20 z-40 rounded-2xl overflow-hidden shadow-2xl border transition-all duration-300 ${
          currentTrack && showVideo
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

      {/* ALWAYS-VISIBLE GLOBAL PLAYBACK CONTROL BAR */}
      <div
        className="fixed bottom-0 left-0 right-0 h-[4.75rem] z-40 border-t backdrop-blur-2xl px-3 sm:px-6 flex items-center justify-between gap-3"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-primary) 90%, transparent)',
          borderColor: 'var(--border-color)'
        }}
      >
        {/* Left: Current Track Info */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {currentTrack ? (
            <>
              {currentTrack.cover ? (
                <img
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className={`w-12 h-12 rounded-xl object-cover shrink-0 shadow-md ${
                    isPlaying ? 'ring-2' : ''
                  }`}
                  style={{ '--tw-ring-color': 'var(--accent-primary)' }}
                />
              ) : (
                <div className="w-12 h-12 rounded-xl theme-surface flex items-center justify-center shrink-0">
                  <Disc3
                    className={`w-6 h-6 ${isPlaying ? 'animate-spin' : 'opacity-60'}`}
                    style={{ animationDuration: '5s', color: 'var(--accent-primary)' }}
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold truncate">{currentTrack.title}</p>
                <p className="text-[11px] opacity-70 truncate">
                  {currentTrack.artist || 'Reproduciendo'} •{' '}
                  <span className="font-mono">
                    Pista {playerIndex + 1} de {playerQueue.length}
                  </span>
                </p>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3 opacity-65">
              <div className="w-11 h-11 rounded-xl theme-surface flex items-center justify-center shrink-0">
                <Radio className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Cuadro de Mandos SonarSync</p>
                <p className="text-[11px] opacity-75 truncate hidden sm:block">
                  Pulsa Play en cualquier canción, álbum o en Mis Listas para reproducir
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Center: Previous / Play-Pause / Next Transport Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={playPrev}
            disabled={!currentTrack || playerIndex <= 0}
            title="Canción anterior"
            className="p-2.5 rounded-full theme-surface disabled:opacity-35 hover:opacity-100 transition"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            disabled={!currentTrack}
            title={isPlaying ? 'Pausar' : 'Reproducir'}
            className="theme-btn-primary w-11 h-11 rounded-full flex items-center justify-center shadow-lg disabled:opacity-35"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={playNext}
            disabled={!currentTrack || (!loopQueue && playerIndex >= playerQueue.length - 1)}
            title="Siguiente canción"
            className="p-2.5 rounded-full theme-surface disabled:opacity-35 hover:opacity-100 transition"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Continuous Auto-Next Mode, Loop & Video Toggle */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-1">
          <button
            type="button"
            onClick={() => setAutoAdvance((a) => !a)}
            title={
              autoAdvance
                ? 'Reproducción continua ACTIVA: al terminar pasa a la siguiente canción automáticamente'
                : 'Reproducción única: se detiene al terminar la canción actual'
            }
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 transition ${
              autoAdvance ? 'theme-elevated ring-1' : 'theme-surface opacity-60 hover:opacity-100'
            }`}
            style={{ '--tw-ring-color': 'var(--accent-primary)' }}
          >
            <ListEnd className="w-3.5 h-3.5" style={autoAdvance ? { color: 'var(--accent-primary)' } : undefined} />
            <span className="hidden md:inline">
              {autoAdvance ? 'Auto-Siguiente ON' : '1 Canción'}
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

          {currentTrack && (
            <>
              <button
                type="button"
                onClick={() => setShowVideo((v) => !v)}
                title={showVideo ? 'Ocultar pantalla de vídeo' : 'Mostrar pantalla de vídeo'}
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
            </>
          )}
        </div>
      </div>
    </>
  );
}
