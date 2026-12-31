import React, { useState } from 'react';
import { FolderPlus, Check, X, Star, Disc } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function CrateChoiceModal() {
  const {
    pendingCratePackage,
    setPendingCratePackage,
    crateState,
    createCrate,
    setDefaultCrate,
    addPackageToCrate
  } = useApp();

  const [newName, setNewName] = useState('');
  const [makeNewDefault, setMakeNewDefault] = useState(false);

  if (!pendingCratePackage) return null;

  const chooseCrate = (crateId) => {
    addPackageToCrate(pendingCratePackage, crateId);
    setPendingCratePackage(null);
  };

  const handleCreateAndAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = createCrate(newName.trim(), makeNewDefault);
    setNewName('');
    setMakeNewDefault(false);
    addPackageToCrate(pendingCratePackage, id);
    setPendingCratePackage(null);
  };

  // Sort so default crate appears right at the top
  const sortedCrates = [...crateState.crates].sort((a, b) =>
    a.id === crateState.defaultCrateId ? -1 : b.id === crateState.defaultCrateId ? 1 : 0
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="theme-dropdown w-full max-w-md rounded-3xl p-6 space-y-5 animate-menu-origin">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {pendingCratePackage.cover ? (
              <img
                src={pendingCratePackage.cover}
                alt={pendingCratePackage.packageName}
                className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-md"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl theme-surface flex items-center justify-center shrink-0">
                <Disc className="w-6 h-6 opacity-60" />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-extrabold">Enviar a Bandeja JDownloader</h3>
              <p className="text-xs opacity-75 truncate">{pendingCratePackage.packageName}</p>
              <p className="text-[11px] font-mono opacity-60">
                {pendingCratePackage.tracks?.length || 0} pistas listas
              </p>
            </div>
          </div>
          <button
            type="button"
            title="Cerrar selector de bandeja"
            onClick={() => setPendingCratePackage(null)}
            className="p-2 rounded-full theme-surface opacity-75 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          <p className="text-[11px] font-mono uppercase tracking-wider opacity-60">
            Elige la bandeja de destino:
          </p>
          {sortedCrates.map((c) => {
            const isDefault = c.id === crateState.defaultCrateId;
            const tracksCount = c.packages.reduce((s, p) => s + (p.tracks?.length || 0), 0);
            return (
              <div
                key={c.id}
                className={`flex items-center justify-between gap-2 p-3 rounded-2xl transition ${
                  isDefault ? 'theme-elevated ring-1' : 'theme-surface hover:opacity-95'
                }`}
                style={{ '--tw-ring-color': 'var(--accent-primary)' }}
              >
                <button
                  type="button"
                  title={`Enviar paquete a la bandeja "${c.name}"`}
                  onClick={() => chooseCrate(c.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold truncate">{c.name}</span>
                    {isDefault && (
                      <span
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/20 shrink-0"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        ★ Predeterminada
                      </span>
                    )}
                  </div>
                  <p className="text-xs opacity-65 mt-0.5">
                    {c.packages.length} discos • {tracksCount} canciones
                  </p>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => setDefaultCrate(c.id)}
                      title="Hacer predeterminada"
                      className="p-2 rounded-xl hover:bg-white/10 opacity-60 hover:opacity-100"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    title={`Guardar en "${c.name}"`}
                    onClick={() => chooseCrate(c.id)}
                    className="theme-btn-primary px-3.5 py-2 text-xs flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Meter aquí
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleCreateAndAdd}
          className="space-y-2.5 pt-3 border-t"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <p className="text-[11px] font-mono uppercase tracking-wider opacity-60">
            O crea una bandeja nueva al vuelo:
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Ej: USB Coche, Rock 90s, Fiesta..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl text-xs theme-surface focus:outline-none"
            />
            <button
              type="submit"
              title="Crear nueva bandeja y guardar las canciones en ella"
              disabled={!newName.trim()}
              className="theme-btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5 shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Crear y añadir
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs opacity-75 cursor-pointer">
            <input
              type="checkbox"
              checked={makeNewDefault}
              onChange={(e) => setMakeNewDefault(e.target.checked)}
              className="accent-pink-500"
            />
            <span>Marcar esta nueva bandeja como predeterminada</span>
          </label>
        </form>
      </div>
    </div>
  );
}
