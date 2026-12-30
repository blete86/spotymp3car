import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { getThemeMeta, getWallpaperMeta } from './utils/themes';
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

function WallpaperBackdrop() {
  const { wallpaper, wallpaperDim, mode } = useApp();
  const wallMeta = getWallpaperMeta(wallpaper);
  if (!wallMeta || !wallMeta.url) return null;

  const alpha = Math.min(0.92, Math.max(0.2, wallpaperDim / 100));
  const overlayBg =
    mode === 'light'
      ? `rgba(248, 246, 253, ${Math.max(0.55, alpha)})`
      : `rgba(8, 9, 15, ${alpha})`;

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <img
        src={wallMeta.url}
        alt=""
        className="w-full h-full object-cover scale-[1.02] transition-opacity duration-500"
      />
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{
          background: overlayBg,
          backdropFilter: 'blur(2.5px)'
        }}
      />
    </div>
  );
}

function MainShell() {
  const {
    activeTab,
    navigateSection,
    theme,
    isUnlocked,
    authChecking,
    playerQueue,
    playerIndex,
    toast
  } = useApp();

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--accent-primary)' }} />
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <>
        <WallpaperBackdrop />
        <div className="relative z-10">
          <LockScreen />
        </div>
      </>
    );
  }

  const meta = getThemeMeta(theme);
  const isSidebarLayout = meta.layout === 'sidebar';
  const hasActivePlayer = playerIndex >= 0 && playerIndex < playerQueue.length;

  const renderContent = () => (
    <>
      {activeTab === 'workspace' && (
        <>
          <SearchBar />
          <TrackList />
        </>
      )}
      {activeTab === 'mylists' && (
        <MyListsPanel onBackToSearch={() => navigateSection('workspace')} />
      )}
      {activeTab === 'crate' && (
        <CrateTray onBackToSearch={() => navigateSection('workspace')} />
      )}
      {activeTab === 'caraudio' && <CarAudioFixerPanel />}
      {activeTab === 'history' && (
        <HistoryPanel onLoadIntoWorkspace={() => navigateSection('workspace', true)} />
      )}
      {activeTab === 'settings' && <SettingsPanel />}
    </>
  );

  return (
    <>
      <WallpaperBackdrop />

      <div
        className={`relative z-10 min-h-screen ${
          isSidebarLayout
            ? `flex flex-col lg:flex-row ${hasActivePlayer ? 'pb-24' : 'pb-8'}`
            : `flex flex-col ${hasActivePlayer ? 'pb-28' : 'pb-12'}`
        }`}
      >
        {isSidebarLayout ? (
          <>
            <SidebarNav activeTab={activeTab} onNavigate={navigateSection} />
            <div className="flex-1 min-w-0 pb-10">
              <div className="lg:hidden flex justify-end px-4 pt-3">
                <ThemeDropdown />
              </div>
              <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 space-y-8">
                {renderContent()}
              </main>
            </div>
          </>
        ) : (
          <>
            <Header activeTab={activeTab} onNavigate={navigateSection} />
            <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 space-y-8 flex-1">
              {renderContent()}
            </main>
          </>
        )}

        {/* Playback Control Deck (Visible ONLY when playback is active!) */}
        <MiniPlayer />

        {/* Modals */}
        <CrateChoiceModal />
        <MyListChoiceModal />
        <ConfirmModal />

        {toast && (
          <div
            className={`fixed ${
              hasActivePlayer ? 'bottom-24' : 'bottom-6'
            } left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full shadow-2xl flex items-center gap-2.5 text-xs font-bold border backdrop-blur-xl animate-elastic`}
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
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
