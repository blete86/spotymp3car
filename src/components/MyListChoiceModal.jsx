import React, { useState } from 'react';
import { ListPlus, Check, X, Star, Heart, Music2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MyListChoiceModal() {
  const {
    pendingListPayload,
    setPendingListPayload,
    myListsState,
    createMyList,
    setDefaultMyList,
    addTracksToMyList
  } = useApp();

  const [newName, setNewName] = useState('');
  const [makeDefault, setMakeDefault] = useState(false);

  if (!pendingListPayload) return null;

  const handleChoose = (listId) => {
    addTracksToMyList(pendingListPayload.tracks, listId);
    setPendingListPayload(null);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = createMyList(newName.trim(), makeDefault);
    setNewName('');
    setMakeDefault(false);
    addTracksToMyList(pendingListPayload.tracks, id);
    setPendingListPayload(null);
  };

  const sorted = [...myListsState.lists].sort((a, b) =>
    a.id === myListsState.defaultListId ? -1 : b.id === myListsState.defaultListId ? 1 : 0
  );

  return (
    <div className="fixed inset-0 z-[65] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="theme-dropdown w-full max-w-md rounded-3xl p-6 space-y-5 animate-menu-origin">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl theme-elevated flex items-center justify-center shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Music2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold">Guardar en Mis Listas</h3>
              <p className="text-xs opacity-75 truncate">{pendingListPayload.title}</p>
              <p className="text-[11px] font-mono opacity-60">
                {pendingListPayload.tracks?.length || 0} canciones (conserva URLs de reproducción)
              </p>
            </div>
          </div>
          <button
            type="button"
            title="Cerrar selector de listas"
            onClick={() => setPendingListPayload(null)}
            className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {sorted.map((lst) => {
            const isDef = lst.id === myListsState.defaultListId;
            return (
              <div
                key={lst.id}
                className={`flex items-center justify-between gap-2 p-3 rounded-2xl transition ${
                  isDef ? 'theme-elevated ring-1' : 'theme-surface hover:opacity-95'
                }`}
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              >
                <button
                  type="button"
                  title={`Guardar canciones en la lista "${lst.name}"`}
                  onClick={() => handleChoose(lst.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2">
                    {lst.id === 'mylist-favs' && <Heart className="w-3.5 h-3.5 fill-current text-rose-500 shrink-0" />}
                    <span className="text-sm font-bold truncate">{lst.name}</span>
                    {isDef && (
                      <span
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/20 shrink-0"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        ★ Predeterminada
                      </span>
                    )}
                  </div>
                  <p className="text-xs opacity-65 mt-0.5">{lst.tracks.length} canciones guardadas</p>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isDef && (
                    <button
                      type="button"
                      onClick={() => setDefaultMyList(lst.id)}
                      title="Hacer predeterminada"
                      className="p-2 rounded-xl hover:bg-white/10 opacity-60 hover:opacity-100"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    title={`Añadir a "${lst.name}"`}
                    onClick={() => handleChoose(lst.id)}
                    className="theme-btn-primary px-3.5 py-2 text-xs flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Añadir
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleCreate}
          className="space-y-2.5 pt-3 border-t"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <p className="text-[11px] font-mono uppercase tracking-wider opacity-60">
            O crea una lista nueva:
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Ej: Viaje, Entreno, Favoritas 2026..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs theme-surface focus:outline-none"
            />
            <button
              type="submit"
              title="Crear nueva lista personal y guardar las canciones en ella"
              disabled={!newName.trim()}
              className="theme-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5 shrink-0"
            >
              <ListPlus className="w-3.5 h-3.5" /> Crear y guardar
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs opacity-75 cursor-pointer">
            <input
              type="checkbox"
              checked={makeDefault}
              onChange={(e) => setMakeDefault(e.target.checked)}
              className="accent-pink-500"
            />
            <span>Marcar como lista predeterminada</span>
          </label>
        </form>
      </div>
    </div>
  );
}
