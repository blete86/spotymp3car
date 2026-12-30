import React, { useState } from 'react';
import { FolderPlus, Check, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function CrateChoiceModal() {
  const {
    pendingCratePackage,
    setPendingCratePackage,
    crateState,
    createCrate,
    addPackageToCrate
  } = useApp();
  const [newName, setNewName] = useState('');

  if (!pendingCratePackage) return null;

  const chooseCrate = (crateId) => {
    addPackageToCrate(pendingCratePackage, crateId);
    setPendingCratePackage(null);
  };

  const handleCreateAndAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = createCrate(newName.trim());
    setNewName('');
    chooseCrate(id);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="theme-card w-full max-w-md p-6 space-y-4 border">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold">¿A qué bandeja quieres enviarlo?</h3>
            <p className="text-xs opacity-70 truncate">{pendingCratePackage.packageName}</p>
          </div>
          <button onClick={() => setPendingCratePackage(null)} className="p-1.5 rounded-lg theme-surface">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {crateState.crates.map((c) => {
            const isDefault = c.id === crateState.defaultCrateId;
            return (
              <button
                key={c.id}
                onClick={() => chooseCrate(c.id)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl theme-surface hover:opacity-90 text-left text-xs"
              >
                <div>
                  <p className="font-bold flex items-center gap-2">
                    <span>{c.name}</span>
                    {isDefault && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full theme-elevated" style={{ color: 'var(--accent-primary)' }}>
                        Predeterminada
                      </span>
                    )}
                  </p>
                  <p className="opacity-65">{c.packages.length} discos</p>
                </div>
                <Check className="w-4 h-4 opacity-70" />
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCreateAndAdd} className="flex gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
          <input
            type="text"
            placeholder="Nueva bandeja (ej. Coche, Flamenco)..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl text-xs theme-surface focus:outline-none"
          />
          <button type="submit" className="theme-btn-primary px-3.5 py-2 rounded-xl text-xs flex items-center gap-1">
            <FolderPlus className="w-3.5 h-3.5" /> Crear y meter
          </button>
        </form>
      </div>
    </div>
  );
}
