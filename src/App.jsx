import React, { useState, useCallback } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { getThemeMeta } from './utils/themes';
import LockScreen from './components/LockScreen';
import Header from './components/Header';
import SidebarNav from './components/SidebarNav';
import SearchBar from './components/SearchBar';
import TrackList from './components/TrackList';
import MyListsPanel from './components/MyListsPanel';
import CrateTray from './components/CrateTray';
import CarAudioFixerPanel from './components/CarAudioFixerPanel';
import HistoryPanel from './components/HistoryPanel';
import SettingsPanel from './components/SettingsPanel';
import MiniPlayer from './components/MiniPlayer';
import CrateChoiceModal from './components/CrateChoiceModal';
import MyListChoiceModal from './components/MyListChoiceModal';
import ConfirmModal from './components/ConfirmModal';
import ThemeDropdown from './components/ThemeDropdown';
import { Loader2, CheckCircle2, AlertCircle, Info } from 'lucide-react';

function MainShell() {
  const { theme, isUnlocked, authChecking, resetWorkspace, toast } = useApp();
  const [activeTab, setActiveTab] = useState('workspace');

  // Navigating via menu or logo resets any open album/artist in Search so returning to Inicio is always clean!
  const handleNavigate = useCallback(
    (nextTab, preserveWorkspace = false) => {
      if (!preserveWorkspace) {
        resetWorkspace();
      }
      setActiveTab(nextTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [resetWorkspace]
  );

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

  const meta = getThemeMeta(theme);
  const isSidebarLayout = meta.layout === 'sidebar';

  const renderContent = () => (
    <>
      {activeTab === 'workspace' && (
        <>
          <SearchBar />
          <TrackList />
        </>
      )}
      {activeTab === 'mylists' && (
        <MyListsPanel onBackToSearch={() => handleNavigate('workspace')} />
      )}
      {activeTab === 'crate' && (
        <CrateTray onBackToSearch={() => handleNavigate('workspace')} />
      )}
      {activeTab === 'caraudio' && <CarAudioFixerPanel />}
      {activeTab === 'history' && (
        <HistoryPanel onLoadIntoWorkspace={() => handleNavigate('workspace', true)} />
      )}
      {activeTab === 'settings' && <SettingsPanel />}
    </>
  );

  return (
    <div className={`min-h-screen ${isSidebarLayout ? 'flex flex-col lg:flex-row pb-20' : 'flex flex-col pb-24'}`}>
      {isSidebarLayout ? (
        <>
          <SidebarNav activeTab={activeTab} onNavigate={handleNavigate} />
          <div className="flex-1 min-w-0 pb-12">
            <div className="lg:hidden flex justify-end px-4 pt-3">
              <ThemeDropdown compact />
            </div>
            <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 space-y-8">
              {renderContent()}
            </main>
          </div>
        </>
      ) : (
        <>
          <Header activeTab={activeTab} onNavigate={handleNavigate} />
          <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 space-y-8 flex-1">
            {renderContent()}
          </main>
        </>
      )}

      {/* Always-Visible Global Playback Control Deck */}
      <MiniPlayer />

      {/* Modals */}
      <CrateChoiceModal />
      <MyListChoiceModal />
      <ConfirmModal />

      {toast && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full shadow-2xl flex items-center gap-2.5 text-xs font-bold border backdrop-blur-xl animate-elastic"
          style={{
            backgroundColor: 'var(--bg-dropdown)',
            borderColor: 'var(--accent-primary)'
          }}
        >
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
