import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import LockScreen from './components/LockScreen';
import Header from './components/Header';
import SearchBar from './components/SearchBar';
import TrackList from './components/TrackList';
import CrateTray from './components/CrateTray';
import HistoryPanel from './components/HistoryPanel';
import SettingsPanel from './components/SettingsPanel';
import MiniPlayer from './components/MiniPlayer';
import CrateChoiceModal from './components/CrateChoiceModal';
import { Loader2, CheckCircle2, AlertCircle, Info } from 'lucide-react';

function MainShell() {
  const { isUnlocked, authChecking, toast } = useApp();
  const [activeTab, setActiveTab] = useState('workspace'); // 'workspace' | 'crate' | 'history' | 'settings'

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--accent-primary)' }} />
      </div>
    );
  }

  if (!isUnlocked) {
    return <LockScreen />;
  }

  return (
    <div className="min-h-screen flex flex-col pb-20">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 space-y-6 flex-1">
        {activeTab === 'workspace' && (
          <>
            <SearchBar />
            <TrackList onGoToCrate={() => setActiveTab('crate')} />
          </>
        )}

        {activeTab === 'crate' && (
          <CrateTray onBackToSearch={() => setActiveTab('workspace')} />
        )}

        {activeTab === 'history' && (
          <HistoryPanel onOpenWorkspace={() => setActiveTab('workspace')} />
        )}

        {activeTab === 'settings' && <SettingsPanel />}
      </main>

      <MiniPlayer />
      <CrateChoiceModal />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold border backdrop-blur-xl transition-all"
             style={{
               backgroundColor: 'var(--bg-secondary)',
               borderColor: 'var(--accent-primary)'
             }}>
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
