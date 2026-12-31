import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ConfirmModal() {
  const { confirmState, closeConfirm } = useApp();

  if (!confirmState) return null;

  const handleAccept = () => {
    const fn = confirmState.onConfirm;
    closeConfirm();
    if (typeof fn === 'function') fn();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="theme-dropdown w-full max-w-md rounded-3xl p-6 space-y-4 animate-menu-origin">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">{confirmState.title || 'Confirmar acción'}</h3>
              <p className="text-xs opacity-75 mt-1 leading-relaxed">{confirmState.message}</p>
            </div>
          </div>
          <button
            type="button"
            title="Cerrar ventana sin hacer cambios"
            onClick={closeConfirm}
            className="p-1.5 rounded-full theme-surface opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            title="Cancelar operación y conservar los datos"
            onClick={closeConfirm}
            className="px-4 py-2.5 rounded-full text-xs font-bold theme-surface hover:opacity-95"
          >
            Cancelar
          </button>
          <button
            type="button"
            title={confirmState.confirmLabel || "Confirmar acción"}
            onClick={handleAccept}
            className={`px-5 py-2.5 rounded-full text-xs font-bold transition ${
              confirmState.danger
                ? 'bg-red-500 text-white hover:bg-red-600 shadow-lg'
                : 'theme-btn-primary'
            }`}
          >
            {confirmState.confirmLabel || 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </div>
  );
}
