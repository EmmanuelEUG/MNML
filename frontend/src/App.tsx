import { useEffect, useMemo } from 'react';
import { useLabViewModel } from './features/lab/viewmodels/useLabViewModel';
import { usePlaybackViewModel } from './features/lab/viewmodels/usePlaybackViewModel';
import { HeaderBar } from './features/lab/components/HeaderBar';
import { PresetSelectorModal } from './features/lab/components/PresetSelectorModal';
import { SidebarControls } from './features/lab/components/SidebarControls';
import { MetricsKpiCards } from './features/lab/components/MetricsKpiCards';
import { PlaybackTimelineBar } from './features/lab/components/PlaybackTimelineBar';
import { RegressionPlot2D } from './features/lab/components/RegressionPlot2D';
import { LossLandscapePlot } from './features/lab/components/LossLandscapePlot';
import { LossCurvePlot } from './features/lab/components/LossCurvePlot';
import { ErrorBanner } from './shared/components/ErrorBanner';

export function App() {
  const lab = useLabViewModel();
  const playback = usePlaybackViewModel();

  useEffect(() => {
    void lab.checkHealth().then((online) => {
      if (online) {
        void lab.loadPresets();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedPresetName = useMemo(() => {
    const found = lab.presets.find((p) => p.id === lab.selectedPresetId);
    return found?.name ?? null;
  }, [lab.presets, lab.selectedPresetId]);

  const points = lab.dataset?.points ?? [];
  const optimum = lab.dataset?.analytical_optimum ?? null;
  const results = lab.simulation?.results ?? [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <HeaderBar
        backendStatus={lab.backendStatus}
        useMockFallback={lab.useMockFallback}
        selectedPresetName={selectedPresetName}
        onOpenPresets={() => lab.setPresetModalOpen(true)}
        onCheckHealth={() => void lab.checkHealth()}
        onResetDemo={lab.resetToDefaultDemo}
      />

      <PresetSelectorModal
        isOpen={lab.isPresetModalOpen}
        presets={lab.presets}
        selectedPresetId={lab.selectedPresetId}
        onClose={() => lab.setPresetModalOpen(false)}
        onSelectPreset={(preset) => void lab.selectPreset(preset)}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 space-y-4">
        <ErrorBanner
          error={lab.error}
          onDismiss={lab.clearError}
          onRetry={() => void lab.runSimulation()}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Panel lateral de parámetros y trayectorias */}
          <div className="lg:col-span-4 xl:col-span-3">
            <SidebarControls
              datasetParams={lab.datasetParams}
              initialW={lab.initialW}
              initialB={lab.initialB}
              epochs={lab.epochs}
              experiments={lab.experiments}
              isGeneratingDataset={lab.isGeneratingDataset}
              isTraining={lab.isTraining}
              onUpdateDatasetParams={lab.updateDatasetParams}
              onGenerateDataset={() => void lab.generateNewDataset()}
              onUpdateInitialParams={lab.updateInitialParams}
              onUpsertExperiment={lab.upsertExperiment}
              onRemoveExperiment={lab.removeExperiment}
              onAddExperiment={lab.addExperimentSlot}
              onRunSimulation={() => void lab.runSimulation()}
            />
          </div>

          {/* Área principal de KPIs, reproductor y gráficas */}
          <div className="space-y-4 lg:col-span-8 xl:col-span-9">
            <MetricsKpiCards
              optimum={optimum}
              currentEpoch={playback.currentEpoch}
              maxEpoch={playback.maxEpoch}
              results={results}
              activeSnapshots={playback.activeSnapshots}
            />

            <PlaybackTimelineBar
              currentEpoch={playback.currentEpoch}
              maxEpoch={playback.maxEpoch}
              isPlaying={playback.isPlaying}
              speed={playback.playbackSpeed}
              onTogglePlay={playback.togglePlay}
              onSeek={playback.seekEpoch}
              onStepForward={playback.stepForward}
              onStepBackward={playback.stepBackward}
              onJumpStart={playback.jumpToStart}
              onJumpEnd={playback.jumpToEnd}
              onChangeSpeed={playback.changeSpeed}
            />

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <RegressionPlot2D
                points={points}
                optimum={optimum}
                activeSnapshots={playback.activeSnapshots}
                axisLabels={lab.axisLabels}
                currentEpoch={playback.currentEpoch}
              />

              <LossLandscapePlot
                lossSurface={lab.lossSurface}
                results={results}
                optimum={optimum}
                initialW={lab.initialW}
                initialB={lab.initialB}
                currentEpoch={playback.currentEpoch}
                viewMode={lab.landscapeViewMode}
                onChangeViewMode={lab.setLandscapeViewMode}
              />
            </div>

            <LossCurvePlot
              results={results}
              optimum={optimum}
              currentEpoch={playback.currentEpoch}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;