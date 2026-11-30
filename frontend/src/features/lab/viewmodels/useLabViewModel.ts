import { useCallback } from 'react';
import {
  DatasetGenerateRequest,
  ExperimentConfig,
  LossSurfaceRequest,
  ScenarioPreset,
  StrategyType,
  TrainSimulationRequest,
} from '../../../domain/types';
import { apiClient, normalizeUnknownError } from '../../../data/apiClient';
import {
  generateMockDataset,
  generateMockLossSurface,
  MOCK_PRESETS,
  runMockSimulation,
} from '../../../data/mockLabData';
import { useLabStore } from '../../../store/useLabStore';
import { safeNumber } from '../../../shared/utils/mathGuards';

function buildLossSurfacePayload(
  points: DatasetGenerateRequest['n_samples'] extends never
    ? never
    : NonNullable<ReturnType<typeof useLabStore.getState>['dataset']>['points'],
  wOpt: number,
  bOpt: number,
  initialW: number,
  initialB: number,
  gridSize = 40
): LossSurfaceRequest {
  const safeWOpt = safeNumber(wOpt, 2.5);
  const safeBOpt = safeNumber(bOpt, 15.0);
  const safeW0 = safeNumber(initialW, -2.0);
  const safeB0 = safeNumber(initialB, 0.0);

  const minW = Math.min(safeWOpt, safeW0);
  const maxW = Math.max(safeWOpt, safeW0);
  const spanW = Math.max(maxW - minW, 2.0);
  const marginW = spanW * 0.2;

  const minB = Math.min(safeBOpt, safeB0);
  const maxB = Math.max(safeBOpt, safeB0);
  const spanB = Math.max(maxB - minB, 5.0);
  const marginB = spanB * 0.2;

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
  const state = useLabStore();

  const checkHealth = useCallback(async () => {
    state.setBackendStatus('checking');
    try {
      await apiClient.getHealth();
      state.setBackendStatus('online');
      state.setUseMockFallback(false);
      return true;
    } catch {
      state.setBackendStatus('offline');
      state.setUseMockFallback(true);
      return false;
    }
  }, [state]);

  const loadPresets = useCallback(async () => {
    try {
      const remotePresets = await apiClient.getPresets();
      state.setBackendStatus('online');
      state.setUseMockFallback(false);
      if (Array.isArray(remotePresets) && remotePresets.length > 0) {
        state.setPresets(remotePresets);
        return remotePresets;
      }
      return state.presets;
    } catch {
      state.setBackendStatus('offline');
      state.setUseMockFallback(true);
      state.setPresets(MOCK_PRESETS);
      return MOCK_PRESETS;
    }
  }, [state]);

  const selectPreset = useCallback(
    async (preset: ScenarioPreset) => {
      state.applyPreset(preset);
      state.clearError();

      const dsPayload: DatasetGenerateRequest = {
        ...preset.default_dataset_params,
      };

      try {
        const dsResponse = await apiClient.generateDataset(dsPayload);
        state.setBackendStatus('online');
        state.setUseMockFallback(false);
        state.setDataset(dsResponse);

        const simPayload: TrainSimulationRequest = {
          points: dsResponse.points,
          initial_w: preset.default_initial_params.initial_w,
          initial_b: preset.default_initial_params.initial_b,
          epochs: preset.default_initial_params.epochs,
          experiments: preset.recommended_experiments.slice(0, 3),
        };

        const simResponse = await apiClient.trainSimulation(simPayload);
        state.setSimulation(simResponse);

        const surfacePayload = buildLossSurfacePayload(
          dsResponse.points,
          dsResponse.analytical_optimum.w_opt,
          dsResponse.analytical_optimum.b_opt,
          preset.default_initial_params.initial_w,
          preset.default_initial_params.initial_b
        );
        const surfaceResponse = await apiClient.getLossSurface(surfacePayload);
        state.setLossSurface(surfaceResponse);
      } catch (err) {
        const normalized = normalizeUnknownError(err);
        if (normalized.kind === 'network_error') {
          state.setBackendStatus('offline');
          state.setUseMockFallback(true);
        } else {
          state.setError(normalized);
        }
      }
    },
    [state]
  );

  const generateNewDataset = useCallback(
    async (overrideParams?: Partial<DatasetGenerateRequest>) => {
      const payload: DatasetGenerateRequest = {
        ...state.datasetParams,
        ...overrideParams,
      };
      if (overrideParams) {
        state.updateDatasetParams(overrideParams);
      }

      state.setIsGeneratingDataset(true);
      state.clearError();

      try {
        const response = await apiClient.generateDataset(payload);
        state.setBackendStatus('online');
        state.setUseMockFallback(false);
        state.setDataset(response);

        const surfacePayload = buildLossSurfacePayload(
          response.points,
          response.analytical_optimum.w_opt,
          response.analytical_optimum.b_opt,
          state.initialW,
          state.initialB
        );
        const surface = await apiClient.getLossSurface(surfacePayload);
        state.setLossSurface(surface);
      } catch (err) {
        const normalized = normalizeUnknownError(err);
        if (normalized.kind === 'network_error') {
          state.setBackendStatus('offline');
          state.setUseMockFallback(true);
          const mockDs = generateMockDataset(payload);
          state.setDataset(mockDs);
          const mockSurface = generateMockLossSurface(
            buildLossSurfacePayload(
              mockDs.points,
              mockDs.analytical_optimum.w_opt,
              mockDs.analytical_optimum.b_opt,
              state.initialW,
              state.initialB
            )
          );
          state.setLossSurface(mockSurface);
        } else {
          state.setError(normalized);
        }
      } finally {
        state.setIsGeneratingDataset(false);
      }
    },
    [state]
  );

  const runSimulation = useCallback(
    async (customExperiments?: ExperimentConfig[]) => {
      const activeDataset =
        state.dataset ?? generateMockDataset(state.datasetParams);
      if (!state.dataset) {
        state.setDataset(activeDataset);
      }

      const activeExperiments = (customExperiments ?? state.experiments).slice(
        0,
        3
      );
      if (activeExperiments.length === 0) return;

      const payload: TrainSimulationRequest = {
        points: activeDataset.points,
        initial_w: state.initialW,
        initial_b: state.initialB,
        epochs: state.epochs,
        experiments: activeExperiments,
      };

      state.setIsTraining(true);
      state.setIsPlaying(false);
      state.clearError();

      try {
        const simResponse = await apiClient.trainSimulation(payload);
        state.setBackendStatus('online');
        state.setUseMockFallback(false);
        state.setSimulation(simResponse);

        const surfacePayload = buildLossSurfacePayload(
          activeDataset.points,
          activeDataset.analytical_optimum.w_opt,
          activeDataset.analytical_optimum.b_opt,
          state.initialW,
          state.initialB
        );
        const surfaceResponse = await apiClient.getLossSurface(surfacePayload);
        state.setLossSurface(surfaceResponse);
      } catch (err) {
        const normalized = normalizeUnknownError(err);
        if (normalized.kind === 'network_error') {
          state.setBackendStatus('offline');
          state.setUseMockFallback(true);
          const mockSim = runMockSimulation(
            payload,
            activeDataset.analytical_optimum
          );
          state.setSimulation(mockSim);
          const mockSurface = generateMockLossSurface(
            buildLossSurfacePayload(
              activeDataset.points,
              activeDataset.analytical_optimum.w_opt,
              activeDataset.analytical_optimum.b_opt,
              state.initialW,
              state.initialB
            )
          );
          state.setLossSurface(mockSurface);
        } else {
          state.setError(normalized);
        }
      } finally {
        state.setIsTraining(false);
      }
    },
    [state]
  );

  const addExperimentSlot = useCallback(() => {
    if (state.experiments.length >= 3) return;
    const nextIndex = state.experiments.length + 1;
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
      learning_rate: 0.015,
      strategy: nextStrategy,
      angle_deviation_deg: nextStrategy === 'suboptimal_angle' ? 30 : 0,
    };

    state.upsertExperiment(newExp);
  }, [state]);

  return {
    ...state,
    checkHealth,
    loadPresets,
    selectPreset,
    generateNewDataset,
    runSimulation,
    addExperimentSlot,
  };
}