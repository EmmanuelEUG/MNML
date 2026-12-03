import { useCallback } from 'react';
import type {
  DataPoint,
  DatasetGenerateRequest,
  ExperimentConfig,
  LossSurfaceRequest,
  ScenarioPreset,
  StrategyType,
  TrainSimulationRequest,
  TrajectoryResult,
} from '../../../domain/types';
import { apiClient, normalizeUnknownError } from '../../../data/apiClient';
import { useLabStore } from '../../../store/useLabStore';
import { isFiniteNumber, safeNumber } from '../../../shared/utils/mathGuards';

function buildLossSurfacePayload(
  points: DataPoint[],
  wOpt: number,
  bOpt: number,
  initialW: number,
  initialB: number,
  trajectories?: TrajectoryResult[],
  gridSize = 40
): LossSurfaceRequest {
  const safeWOpt = safeNumber(wOpt, 0);
  const safeBOpt = safeNumber(bOpt, 0);
  const safeW0 = safeNumber(initialW, 0);
  const safeB0 = safeNumber(initialB, 0);

  const wCandidates: number[] = [safeWOpt, safeW0];
  const bCandidates: number[] = [safeBOpt, safeB0];

  const baseSpanW = Math.max(Math.abs(safeWOpt - safeW0), 2.0);
  const baseSpanB = Math.max(Math.abs(safeBOpt - safeB0), 5.0);
  const maxWDeviation = baseSpanW * 3.0;
  const maxBDeviation = baseSpanB * 3.0;

  if (Array.isArray(trajectories)) {
    for (const traj of trajectories) {
      if (traj.status === 'diverged') continue;
      for (const snap of traj.history) {
        if (!isFiniteNumber(snap.w) || !isFiniteNumber(snap.b)) continue;
        if (Math.abs(snap.w - safeWOpt) <= maxWDeviation) {
          wCandidates.push(snap.w);
        }
        if (Math.abs(snap.b - safeBOpt) <= maxBDeviation) {
          bCandidates.push(snap.b);
        }
      }
    }
  }

  const minW = Math.min(...wCandidates);
  const maxW = Math.max(...wCandidates);
  const spanW = Math.max(maxW - minW, 2.0);
  const marginW = spanW * 0.25;

  const minB = Math.min(...bCandidates);
  const maxB = Math.max(...bCandidates);
  const spanB = Math.max(maxB - minB, 5.0);
  const marginB = spanB * 0.25;

  return {
    points,
    w_min: Number((minW - marginW).toFixed(4)),
    w_max: Number((maxW + marginW).toFixed(4)),
    b_min: Number((minB - marginB).toFixed(4)),
    b_max: Number((maxB + marginB).toFixed(4)),
    grid_size: gridSize,
  };
}

export function useLabViewModel() {
  const backendStatus = useLabStore((s) => s.backendStatus);
  const isInitializing = useLabStore((s) => s.isInitializing);
  const presets = useLabStore((s) => s.presets);
  const selectedPresetId = useLabStore((s) => s.selectedPresetId);
  const isPresetModalOpen = useLabStore((s) => s.isPresetModalOpen);
  const axisLabels = useLabStore((s) => s.axisLabels);
  const datasetParams = useLabStore((s) => s.datasetParams);
  const dataset = useLabStore((s) => s.dataset);
  const isGeneratingDataset = useLabStore((s) => s.isGeneratingDataset);
  const initialW = useLabStore((s) => s.initialW);
  const initialB = useLabStore((s) => s.initialB);
  const epochs = useLabStore((s) => s.epochs);
  const experiments = useLabStore((s) => s.experiments);
  const simulation = useLabStore((s) => s.simulation);
  const lossSurface = useLabStore((s) => s.lossSurface);
  const isTraining = useLabStore((s) => s.isTraining);
  const isLoadingSurface = useLabStore((s) => s.isLoadingSurface);
  const landscapeViewMode = useLabStore((s) => s.landscapeViewMode);
  const error = useLabStore((s) => s.error);

  const setPresetModalOpen = useLabStore((s) => s.setPresetModalOpen);
  const updateDatasetParams = useLabStore((s) => s.updateDatasetParams);
  const updateInitialParams = useLabStore((s) => s.updateInitialParams);
  const upsertExperiment = useLabStore((s) => s.upsertExperiment);
  const removeExperiment = useLabStore((s) => s.removeExperiment);
  const setLandscapeViewMode = useLabStore((s) => s.setLandscapeViewMode);
  const clearError = useLabStore((s) => s.clearError);

  const checkHealth = useCallback(async () => {
    const store = useLabStore.getState();
    store.setBackendStatus('checking');
    try {
      await apiClient.getHealth();
      store.setBackendStatus('online');
      return true;
    } catch (err) {
      store.setBackendStatus('offline');
      store.setError(normalizeUnknownError(err));
      return false;
    }
  }, []);

  const executePresetPipeline = useCallback(
    async (preset: ScenarioPreset, options?: { jumpToEnd?: boolean }) => {
      const store = useLabStore.getState();
      store.applyPresetParams(preset);
      store.setIsGeneratingDataset(true);
      store.setIsTraining(true);
      store.setIsLoadingSurface(true);
      store.clearError();

      try {
        const dsResponse = await apiClient.generateDataset({
          ...preset.default_dataset_params,
        });
        store.setBackendStatus('online');
        store.setDataset(dsResponse);

        const simPayload: TrainSimulationRequest = {
          points: dsResponse.points,
          initial_w: preset.default_initial_params.initial_w,
          initial_b: preset.default_initial_params.initial_b,
          epochs: preset.default_initial_params.epochs,
          experiments: preset.recommended_experiments.slice(0, 3),
        };
        const simResponse = await apiClient.trainSimulation(simPayload);
        store.setSimulation(simResponse, {
          jumpToEnd: options?.jumpToEnd ?? true,
        });

        const surfacePayload = buildLossSurfacePayload(
          dsResponse.points,
          dsResponse.analytical_optimum.w_opt,
          dsResponse.analytical_optimum.b_opt,
          preset.default_initial_params.initial_w,
          preset.default_initial_params.initial_b,
          simResponse.results
        );
        const surfaceResponse = await apiClient.getLossSurface(surfacePayload);
        store.setLossSurface(surfaceResponse);
      } catch (err) {
        const normalized = normalizeUnknownError(err);
        if (normalized.kind === 'network_error') {
          store.setBackendStatus('offline');
        }
        store.setError(normalized);
      } finally {
        store.setIsGeneratingDataset(false);
        store.setIsTraining(false);
        store.setIsLoadingSurface(false);
      }
    },
    []
  );

  const selectPreset = useCallback(
    async (preset: ScenarioPreset) => {
      await executePresetPipeline(preset, { jumpToEnd: true });
    },
    [executePresetPipeline]
  );

  const initializeLab = useCallback(async () => {
    const store = useLabStore.getState();
    store.setIsInitializing(true);
    store.setBackendStatus('checking');
    store.clearError();

    try {
      await apiClient.getHealth();
      store.setBackendStatus('online');

      const remotePresets = await apiClient.getPresets();
      store.setPresets(remotePresets);

      if (remotePresets.length > 0) {
        await executePresetPipeline(remotePresets[0], { jumpToEnd: true });
      }
    } catch (err) {
      const normalized = normalizeUnknownError(err);
      if (normalized.kind === 'network_error') {
        store.setBackendStatus('offline');
      }
      store.setError(normalized);
    } finally {
      useLabStore.getState().setIsInitializing(false);
    }
  }, [executePresetPipeline]);

  const generateNewDataset = useCallback(
    async (overrideParams?: Partial<DatasetGenerateRequest>) => {
      const store = useLabStore.getState();
      const payload: DatasetGenerateRequest = {
        ...store.datasetParams,
        ...overrideParams,
      };
      if (overrideParams) {
        store.updateDatasetParams(overrideParams);
      }

      store.setIsGeneratingDataset(true);
      store.setIsTraining(true);
      store.setIsLoadingSurface(true);
      store.setIsPlaying(false);
      store.clearError();

      try {
        const dsResponse = await apiClient.generateDataset(payload);
        store.setBackendStatus('online');
        store.setDataset(dsResponse);

        const fresh = useLabStore.getState();
        const activeExperiments = fresh.experiments.slice(0, 3);
        let trajectories: TrajectoryResult[] | undefined;

        if (activeExperiments.length > 0) {
          const simResponse = await apiClient.trainSimulation({
            points: dsResponse.points,
            initial_w: fresh.initialW,
            initial_b: fresh.initialB,
            epochs: fresh.epochs,
            experiments: activeExperiments,
          });
          store.setSimulation(simResponse, { jumpToEnd: true });
          trajectories = simResponse.results;
        }

        const surfacePayload = buildLossSurfacePayload(
          dsResponse.points,
          dsResponse.analytical_optimum.w_opt,
          dsResponse.analytical_optimum.b_opt,
          fresh.initialW,
          fresh.initialB,
          trajectories
        );
        const surface = await apiClient.getLossSurface(surfacePayload);
        store.setLossSurface(surface);
      } catch (err) {
        const normalized = normalizeUnknownError(err);
        if (normalized.kind === 'network_error') {
          store.setBackendStatus('offline');
        }
        store.setError(normalized);
      } finally {
        store.setIsGeneratingDataset(false);
        store.setIsTraining(false);
        store.setIsLoadingSurface(false);
      }
    },
    []
  );

  const runSimulation = useCallback(
    async (customExperiments?: ExperimentConfig[]) => {
      const store = useLabStore.getState();
      let activeDataset = store.dataset;

      const activeExperiments = (customExperiments ?? store.experiments).slice(
        0,
        3
      );
      if (activeExperiments.length === 0) return;

      store.setIsTraining(true);
      store.setIsLoadingSurface(true);
      store.setIsPlaying(false);
      store.clearError();

      try {
        if (!activeDataset) {
          activeDataset = await apiClient.generateDataset(store.datasetParams);
          store.setDataset(activeDataset);
        }

        const fresh = useLabStore.getState();
        const payload: TrainSimulationRequest = {
          points: activeDataset.points,
          initial_w: fresh.initialW,
          initial_b: fresh.initialB,
          epochs: fresh.epochs,
          experiments: activeExperiments,
        };

        const simResponse = await apiClient.trainSimulation(payload);
        store.setBackendStatus('online');
        store.setSimulation(simResponse, { jumpToEnd: false });

        const surfacePayload = buildLossSurfacePayload(
          activeDataset.points,
          activeDataset.analytical_optimum.w_opt,
          activeDataset.analytical_optimum.b_opt,
          fresh.initialW,
          fresh.initialB,
          simResponse.results
        );
        const surfaceResponse = await apiClient.getLossSurface(surfacePayload);
        store.setLossSurface(surfaceResponse);
      } catch (err) {
        const normalized = normalizeUnknownError(err);
        if (normalized.kind === 'network_error') {
          store.setBackendStatus('offline');
        }
        store.setError(normalized);
      } finally {
        store.setIsTraining(false);
        store.setIsLoadingSurface(false);
      }
    },
    []
  );

  const resetToDefaultDemo = useCallback(async () => {
    const store = useLabStore.getState();
    if (store.presets.length > 0) {
      await executePresetPipeline(store.presets[0], { jumpToEnd: true });
      return;
    }
    await initializeLab();
  }, [executePresetPipeline, initializeLab]);

  const addExperimentSlot = useCallback(() => {
    const store = useLabStore.getState();
    if (store.experiments.length >= 3) return;
    const nextIndex = store.experiments.length + 1;
    const strategies: StrategyType[] = [
      'optimal_gradient',
      'suboptimal_angle',
      'coordinate_descent',
    ];
    const nextStrategy =
      strategies[(nextIndex - 1) % strategies.length] ?? 'optimal_gradient';

    const newExp: ExperimentConfig = {
      id: `exp_custom_${Date.now()}_${nextIndex}`,
      label: `Trayectoria ${nextIndex}`,
      learning_rate: 0.02,
      strategy: nextStrategy,
      angle_deviation_deg: nextStrategy === 'suboptimal_angle' ? 45 : 0,
    };

    store.upsertExperiment(newExp);
  }, []);

  return {
    backendStatus,
    isInitializing,
    presets,
    selectedPresetId,
    isPresetModalOpen,
    axisLabels,
    datasetParams,
    dataset,
    isGeneratingDataset,
    initialW,
    initialB,
    epochs,
    experiments,
    simulation,
    lossSurface,
    isTraining,
    isLoadingSurface,
    landscapeViewMode,
    error,
    setPresetModalOpen,
    updateDatasetParams,
    updateInitialParams,
    upsertExperiment,
    removeExperiment,
    setLandscapeViewMode,
    clearError,
    checkHealth,
    initializeLab,
    selectPreset,
    generateNewDataset,
    runSimulation,
    resetToDefaultDemo,
    addExperimentSlot,
  };
}
