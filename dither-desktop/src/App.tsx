import React, { useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { Viewport } from './components/Viewport';
import { Sidebar } from './components/Sidebar';
import { PresetDrawer } from './components/PresetDrawer';
import { HistoryDrawer } from './components/HistoryDrawer';
import { ExportModal } from './components/ExportModal';
import { CMYKSeparationModal } from './components/CMYKSeparationModal';
import { VisualLab } from './components/VisualLab';
import { DitherEffectStudio } from './components/DitherEffectStudio';
import { Toast } from './components/Toast';
import { useDitherProject } from './state/useDitherProject';
import { SAMPLE_IMAGES } from './engine/sample-images';
import './App.css';

export const App: React.FC = () => {
  const {
    // Images
    originalImage,
    ditheredImage,
    imageFileName,
    // Operations
    loadFile,
    loadSample,
    saveProject,
    openProject,
    exportImage,
    exportCMYK,
    exportBatch,
    cancelBatchExport,
    // Config
    config,
    updateConfig,
    // History
    history,
    historyIndex,
    canUndo,
    canRedo,
    undo,
    redo,
    jumpToHistory,
    // Presets
    builtinPresets,
    userPresets,
    applyPreset,
    saveUserPreset,
    deleteUserPreset,
    // Drawers
    isPresetDrawerOpen,
    setIsPresetDrawerOpen,
    isHistoryDrawerOpen,
    setIsHistoryDrawerOpen,
    isExportModalOpen,
    setIsExportModalOpen,
    // Viewport
    zoom,
    setZoom,
    pan,
    setPan,
    viewMode,
    setViewMode,
    splitPos,
    setSplitPos,
    crispPixels,
    setCrispPixels,
    // Status
    isProcessing,
    batchProgress,
    batchErrorLog,
    stats,
    error,
    clearError,
  } = useDitherProject();

  const [isComparisonLabOpen, setIsComparisonLabOpen] = React.useState(false);
  const [isDitherEffectOpen, setIsDitherEffectOpen] = React.useState(false);
  const [isCMYKSeparationOpen, setIsCMYKSeparationOpen] = React.useState(false);
  const [isNightMode, setIsNightMode] = React.useState(() => {
    try {
      return localStorage.getItem('dither-theme') === 'night';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = isNightMode ? 'night' : 'day';
    document.documentElement.style.colorScheme = isNightMode ? 'dark' : 'light';
    try {
      localStorage.setItem('dither-theme', isNightMode ? 'night' : 'day');
    } catch {
      // Theme changes still work when browser storage is unavailable.
    }
  }, [isNightMode]);

  // Keyboard shortcuts listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid firing shortcuts when user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveProject();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setIsExportModalOpen(true);
      } else if (e.key === '0' || e.key.toLowerCase() === 'f') {
        // Fit to screen shortcut
        setZoom(1.0);
        setPan({ x: 0, y: 0 });
      } else if (e.key === '1') {
        // 100% Zoom
        setZoom(1.0);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(16.0, Math.round((z + 0.25) * 100) / 100));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.1, Math.round((z - 0.25) * 100) / 100));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, saveProject, setIsExportModalOpen, setZoom, setPan]);

  const handleSelectSample = useCallback(
    (sampleId: string) => {
      const found = SAMPLE_IMAGES.find((s) => s.id === sampleId);
      if (found) {
        loadSample(found);
      }
    },
    [loadSample]
  );

  const handleResetAdjustments = useCallback(() => {
    updateConfig(
      (prev) => ({
        ...prev,
        adjustments: Object.fromEntries(
          Object.entries(prev.adjustments).map(([key, value]) => {
            if (typeof value === 'boolean') return [key, false];
            if (typeof value === 'number') return [key, key === 'gamma' ? 1 : 0];
            return [key, value];
          })
        ) as typeof prev.adjustments,
      }),
      'Restablecer ajustes'
    );
  }, [updateConfig]);

  return (
    <div className="ds-app">
      {/* Top Application Header */}
      <Header
        imageName={imageFileName}
        originalWidth={originalImage?.width}
        originalHeight={originalImage?.height}
        onOpenFile={loadFile}
        onOpenProject={openProject}
        onSaveProject={saveProject}
        onSelectSample={handleSelectSample}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onTogglePresets={() => setIsPresetDrawerOpen(true)}
        onToggleHistory={() => setIsHistoryDrawerOpen(true)}
        onToggleLab={() => setIsComparisonLabOpen(true)}
        onToggleDitherEffect={() => setIsDitherEffectOpen(true)}
        onToggleCMYK={() => setIsCMYKSeparationOpen(true)}
        onOpenExport={() => setIsExportModalOpen(true)}
        stats={stats}
        isProcessing={isProcessing}
        isNightMode={isNightMode}
        onToggleNightMode={() => setIsNightMode((mode) => !mode)}
      />

      {/* Main Workspace: Viewport and Sidebar */}
      <main className="ds-workspace">
        <Viewport
          originalImage={originalImage}
          ditheredImage={ditheredImage}
          zoom={zoom}
          setZoom={setZoom}
          pan={pan}
          setPan={setPan}
          viewMode={viewMode}
          setViewMode={setViewMode}
          splitPos={splitPos}
          setSplitPos={setSplitPos}
          crispPixels={crispPixels}
          setCrispPixels={setCrispPixels}
          onFileDrop={loadFile}
        />

        <Sidebar
          config={config}
          originalImage={originalImage}
          onChangeConfig={updateConfig}
          onResetAdjustments={handleResetAdjustments}
        />
      </main>

      {/* Slide-out Presets Drawer */}
      <PresetDrawer
        isOpen={isPresetDrawerOpen}
        onClose={() => setIsPresetDrawerOpen(false)}
        builtinPresets={builtinPresets}
        userPresets={userPresets}
        onApplyPreset={applyPreset}
        onSavePreset={saveUserPreset}
        onDeletePreset={deleteUserPreset}
      />

      {/* Slide-out History Timeline Drawer */}
      <HistoryDrawer
        isOpen={isHistoryDrawerOpen}
        onClose={() => setIsHistoryDrawerOpen(false)}
        history={history}
        currentIndex={historyIndex}
        onJumpTo={jumpToHistory}
      />

      {/* Full-Resolution Export Dialog */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        originalWidth={originalImage?.width || 800}
        originalHeight={originalImage?.height || 600}
        imageFileName={imageFileName}
        algorithm={config.algorithm}
        onExport={exportImage}
        onBatchExport={exportBatch}
        onCancelBatch={cancelBatchExport}
        isProcessing={isProcessing}
        batchProgress={batchProgress}
        batchErrorLog={batchErrorLog}
      />

      <CMYKSeparationModal
        isOpen={isCMYKSeparationOpen}
        sourceImage={ditheredImage}
        imageFileName={imageFileName}
        isProcessing={isProcessing}
        onClose={() => setIsCMYKSeparationOpen(false)}
        onExport={exportCMYK}
      />

      {/* Visual Experimentation Lab Workbench */}
      <VisualLab
        isOpen={isComparisonLabOpen}
        onClose={() => setIsComparisonLabOpen(false)}
        originalImage={originalImage}
        currentDitheredImage={ditheredImage}
        onSavePreset={(p) => saveUserPreset(p.name, p.description)}
        onApplyConfigToMain={(cfg) => updateConfig(cfg, 'Aplicado desde Visual Lab')}
      />

      <DitherEffectStudio
        isOpen={isDitherEffectOpen}
        onClose={() => setIsDitherEffectOpen(false)}
        originalImage={originalImage}
        imageFileName={imageFileName}
      />

      {/* Toast Notification for errors */}
      <Toast error={error} onClose={clearError} />
    </div>
  );
};

export default App;
