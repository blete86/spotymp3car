import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { getThemeMeta } from './utils/themes';
import LockScreen from './components/LockScreen';
import Header from './components/Header';
import SidebarNav from './components/SidebarNav';
import SearchBar from './components/SearchBar';
import TrackList from './components/TrackList';
import MyListsPanel from './components/MyListsPanel';
import NowPlayingPanel from './components/NowPlayingPanel';
import CrateTray from './components/CrateTray';
import CarAudioFixerPanel from './components/CarAudioFixerPanel';
import HistoryPanel from './components/HistoryPanel';
import DashboardPanel from './components/DashboardPanel';
import SettingsPanel from './components/SettingsPanel';
import MiniPlayer from './components/MiniPlayer';
import CrateChoiceModal from './components/CrateChoiceModal';
import MyListChoiceModal from './components/MyListChoiceModal';
import ConfirmModal from './components/ConfirmModal';
import ThemeDropdown from './components/ThemeDropdown';
import { Loader2, CheckCircle2, AlertCircle, Info } from 'lucide-react';

class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Error inesperado de renderizado' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 rounded-3xl theme-surface text-center space-y-4 my-6">
          <p className="text-base font-extrabold text-red-400">
            Se detectó un problema al mostrar esta vista
          </p>
          <p className="text-xs opacity-70 font-mono">{this.state.errorMsg}</p>
          <button
            type="button"
            title="Restablecer la vista actual y volver al estado limpio"
            onClick={() => {
              this.setState({ hasError: false, errorMsg: '' });
              this.props.onRecover?.();
            }}
            className="theme-btn-primary px-5 py-2.5 text-xs"
          >
            Restablecer vista actual
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function WallpaperBackdrop() {
  const { wallpaper, resolveWallpaperObj, wallpaperDim, mode } = useApp();
  const wallMeta = resolveWallpaperObj(wallpaper);
  if (!wallMeta || !wallMeta.url) return null;

  const alpha = Math.min(0.94, Math.max(0, Number(wallpaperDim) / 100));
  const overlayBg =
    mode === 'light'
      ? `rgba(248, 246, 253, ${alpha.toFixed(2)})`
      : `rgba(8, 9, 15, ${alpha.toFixed(2)})`;

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <img
        src={wallMeta.url}
        alt=""
        className="w-full h-full object-cover scale-[1.01] transition-all duration-500"
      />
      <div
        className="absolute inset-0 transition-all duration-200"
        style={{
          backgroundColor: overlayBg
        }}
      />
    </div>
  );
}

function MainShell() {
  const {
    activeTab,
    navigateSection,
    resetWorkspace,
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
      {activeTab === 'playing' && (
        <NowPlayingPanel onBackToSearch={() => navigateSection('workspace')} />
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
      {activeTab === 'dashboard' && <DashboardPanel onNavigate={navigateSection} />}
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
            <div className="flex-1 min-w-0 lg:pl-64 pb-10">
              <div className="lg:hidden flex justify-end px-4 pt-3">
                <ThemeDropdown />
              </div>
              <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 space-y-8">
                <ViewErrorBoundary key={activeTab} onRecover={resetWorkspace}>{renderContent()}</ViewErrorBoundary>
              </main>
            </div>
          </>
        ) : (
          <>
            <Header activeTab={activeTab} onNavigate={navigateSection} />
            <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 space-y-8 flex-1">
              <ViewErrorBoundary key={activeTab} onRecover={resetWorkspace}>{renderContent()}</ViewErrorBoundary>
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
