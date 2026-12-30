import React from 'react';
import { X, ExternalLink, Volume2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MiniPlayer() {
  const { previewTrack, setPreviewTrack } = useApp();

  if (!previewTrack) return null;

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 theme-card rounded-3xl p-3.5 shadow-2xl border"
         style={{ borderColor: 'var(--accent-primary)' }}>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">
              {previewTrack.artist} — {previewTrack.title}
            </p>
            <p className="text-[10px] opacity-70 truncate">{previewTrack.ytTitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <a
            href={`https://www.youtube.com/watch?v=${previewTrack.videoId}`}
            target="_blank"
            rel="noreferrer"
            className="p-1.5 rounded-lg theme-surface opacity-75 hover:opacity-100"
            title="Abrir en YouTube"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            onClick={() => setPreviewTrack(null)}
            className="p-1.5 rounded-lg theme-surface opacity-75 hover:opacity-100"
            title="Cerrar pre-escucha"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden aspect-video bg-black">
        <iframe
          title="SonarSync Preview"
          src={`https://www.youtube-nocookie.com/embed/${previewTrack.videoId}?autoplay=1`}
          className="w-full h-full"
          allow="autoplay; encrypted-media"
          allowFullScreen
        />
      </div>
    </div>
  );
}
