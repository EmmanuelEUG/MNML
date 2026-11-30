import { create } from 'zustand';
import {
  ActiveAxisLabels,
  AppError,
  BackendConnectionStatus,
  DatasetGenerateRequest,
  DatasetGenerateResponse,
  ExperimentConfig,
  LandscapeViewMode,
  LossSurfaceResponse,
  PlaybackSpeed,
  ScenarioPreset,
  TrainSimulationResponse,
} from '../domain/types';
import {
  generateMockDataset,
  generateMockLossSurface,
  MOCK_PRESETS,
  runMockSimulation,
} from '../data/mockLabData';

const initialPreset = MOCK_PRESETS[0];
const initialDataset = generateMockDataset(initialPreset.default_dataset_params);
const initialSimulation = runMockSimulation(
  {
    points: initialDataset.points,
    initial_w: initialPreset.default_initial_params.initial_w,
    initial_b: initialPreset.default_initial_params.initial_b,
    epochs: initialPreset.default_initial_params.epochs,
    experiments: initialPreset.recommended_experiments.slice(0, 3),
  },
  initialDataset.analytical_optimum
);

function computeBoundsWithMargin(
  dataset: DatasetGenerateResponse,
  initialW: number,
  initialB: number
): {
  w_min: number;
  w_max: number;
  b_min: number;
  b_max: number;
} {
  const wOpt = dataset.analytical_optimum.w_opt;
  const bOpt = dataset.analytical_optimum.b_opt;

  const wValues = [initialW, wOpt].filter((v) => Number.isFinite(v));
  const bValues = [initialB, bOpt].filter((v) => Number.isFinite(v));

  const minWBase = wValues.length > 0 ? Math.min(...wValues) : -10;
  const maxWBase = wValues.length > 0 ? Math.max(...wValues) : 10;
  const spanW = Math.max(maxWBase - minWBase, 2.0);
  const marginW = spanW * 0.2;

  const minBBase = bValues.length > 0 ? Math.min(...bValues) : -20;
  const maxBBase = bValues.length > 0 ? Math.max(...bValues) : 50;
  const spanB = Math.max(maxBBase - minBBase, 5.0);
  const marginB = spanB * 0.2;

  return {
    w_min: Number((minWBase - marginW).toFixed(4)),
    w_max: Number((maxWBase + marginW).toFixed(4)),
    b_min: Number((minBBase - marginB).toFixed(4)),
    b_max: Number((maxBBase + marginB).toFixed(4)),
  };
}

const initialBounds = computeBoundsWithMargin(
  initialDataset,
  initialPreset.default_initial_params.initial_w,
  initialPreset.default_initial_params.initial_b
);

const initialSurface = generateMockLossSurface({
  points: initialDataset.points,
  ...initialBounds,
  grid_size: 40,
});

function computeMaxEpoch(sim: TrainSimulationResponse | null): number {
  if (!sim || sim.results.length === 0) return 0;
  let maxLen = 0;
  for (const traj of sim.results) {
    if (Array.isArray(traj.history) && traj.history.length > maxLen) {
      maxLen = traj.history.length;
    }
  }
  return Math.max(0, maxLen - 1);
}

export interface LabStoreState {
  // Conexión y catálogo
  backendStatus: BackendConnectionStatus;
  presets: ScenarioPreset[];
  selectedPresetId: string | null;
  isPresetModalOpen: boolean;
  axisLabels: ActiveAxisLabels;

  // Dataset y parámetros
  datasetParams: DatasetGenerateRequest;
  dataset: DatasetGenerateResponse | null;
  isGeneratingDataset: boolean;

  // Parámetros iniciales y hasta 3 experimentos
  initialW: number;
  initialB: number;
  epochs: number;
  experiments: ExperimentConfig[];

  // Simulación y superficie de pérdida
  simulation: TrainSimulationResponse | null;
  lossSurface: LossSurfaceResponse | null;
  isTraining: boolean;
  isLoadingSurface: boolean;
  landscapeViewMode: LandscapeViewMode;

  // Reproductor temporal
  currentEpoch: number;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;

  // Errores de red / API / validación
  error: AppError | null;
  useMockFallback: boolean;

  // Acciones mutadoras inmutables
  setBackendStatus: (status: BackendConnectionStatus) => void;
  setUseMockFallback: (enabled: boolean) => void;
  setPresets: (presets: ScenarioPreset[]) => void;
  setPresetModalOpen: (isOpen: boolean) => void;
  applyPreset: (preset: ScenarioPreset) => void;
  updateDatasetParams: (patch: Partial<DatasetGenerateRequest>) => void;
  setDataset: (dataset: DatasetGenerateResponse) => void;
  setIsGeneratingDataset: (loading: boolean) => void;
  updateInitialParams: (
    patch: Partial<{ initialW: number; initialB: number; epochs: number }>
  ) => void;
  setExperiments: (experiments: ExperimentConfig[]) => void;
  upsertExperiment: (experiment: ExperimentConfig) => void;
  removeExperiment: (experimentId: string) => void;
  setSimulation: (simulation: TrainSimulationResponse) => void;
  setIsTraining: (loading: boolean) => void;
  setLossSurface: (surface: LossSurfaceResponse) => void;
  setIsLoadingSurface: (loading: boolean) => void;
  setLandscapeViewMode: (mode: LandscapeViewMode) => void;
  setCurrentEpoch: (epoch: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  setError: (error: AppError | null) => void;
  clearError: () => void;
  resetToDefaultDemo: () => void;
}

export const useLabStore = create<LabStoreState>((set) => ({
  backendStatus: 'idle',
  presets: MOCK_PRESETS,
  selectedPresetId: initialPreset.id,
  isPresetModalOpen: false,
  axisLabels: {
    xLabel: initialPreset.x_label,
    yLabel: initialPreset.y_label,
    xUnit: initialPreset.x_unit,
    yUnit: initialPreset.y_unit,
  },

  datasetParams: { ...initialPreset.default_dataset_params },
  dataset: initialDataset,
  isGeneratingDataset: false,

  initialW: initialPreset.default_initial_params.initial_w,
  initialB: initialPreset.default_initial_params.initial_b,
  epochs: initialPreset.default_initial_params.epochs,
  experiments: initialPreset.recommended_experiments.slice(0, 3),

  simulation: initialSimulation,
  lossSurface: initialSurface,
  isTraining: false,
  isLoadingSurface: false,
  landscapeViewMode: 'contour',

  currentEpoch: computeMaxEpoch(initialSimulation),
  isPlaying: false,
  playbackSpeed: 1,

  error: null,
  useMockFallback: true,

  setBackendStatus: (backendStatus) => set({ backendStatus }),
  setUseMockFallback: (useMockFallback) => set({ useMockFallback }),
  setPresets: (presets) => set({ presets }),
  setPresetModalOpen: (isPresetModalOpen) => set({ isPresetModalOpen }),

  applyPreset: (preset) =>
    set((state) => {
      const nextDatasetParams = { ...preset.default_dataset_params };
      const nextInitialW = preset.default_initial_params.initial_w;
      const nextInitialB = preset.default_initial_params.initial_b;
      const nextEpochs = preset.default_initial_params.epochs;
      const nextExperiments = preset.recommended_experiments.slice(0, 3);

      const nextDataset = generateMockDataset(nextDatasetParams);
      const nextSimulation = runMockSimulation(
        {
          points: nextDataset.points,
          initial_w: nextInitialW,
          initial_b: nextInitialB,
          epochs: nextEpochs,
          experiments: nextExperiments,
        },
        nextDataset.analytical_optimum
      );
      const bounds = computeBoundsWithMargin(
        nextDataset,
        nextInitialW,
        nextInitialB
      );
      const nextSurface = generateMockLossSurface({
        points: nextDataset.points,
        ...bounds,
        grid_size: 40,
      });

      return {
        ...state,
        selectedPresetId: preset.id,
        isPresetModalOpen: false,
        axisLabels: {
          xLabel: preset.x_label,
          yLabel: preset.y_label,
          xUnit: preset.x_unit,
          yUnit: preset.y_unit,
        },
        datasetParams: nextDatasetParams,
        dataset: nextDataset,
        initialW: nextInitialW,
        initialB: nextInitialB,
        epochs: nextEpochs,
        experiments: nextExperiments,
        simulation: nextSimulation,
        lossSurface: nextSurface,
        currentEpoch: 0,
        isPlaying: false,
        error: null,
      };
    }),

  updateDatasetParams: (patch) =>
    set((state) => ({
      datasetParams: {
        ...state.datasetParams,
        ...patch,
      },
    })),

  setDataset: (dataset) =>
    set({
      dataset,
      error: null,
    }),

  setIsGeneratingDataset: (isGeneratingDataset) =>
    set({ isGeneratingDataset }),

  updateInitialParams: (patch) =>
    set((state) => ({
      initialW: patch.initialW !== undefined ? patch.initialW : state.initialW,
      initialB: patch.initialB !== undefined ? patch.initialB : state.initialB,
      epochs: patch.epochs !== undefined ? patch.epochs : state.epochs,
    })),

  setExperiments: (experiments) =>
    set({ experiments: experiments.slice(0, 3) }),

  upsertExperiment: (experiment) =>
    set((state) => {
      const existingIndex = state.experiments.findIndex(
        (item) => item.id === experiment.id
      );
      if (existingIndex >= 0) {
        const updated = [...state.experiments];
        updated[existingIndex] = experiment;
        return { experiments: updated };
      }
      if (state.experiments.length >= 3) {
        return { experiments: state.experiments };
      }
      return { experiments: [...state.experiments, experiment] };
    }),

  removeExperiment: (experimentId) =>
    set((state) => {
      if (state.experiments.length <= 1) {
        return { experiments: state.experiments };
      }
      return {
        experiments: state.experiments.filter(
          (item) => item.id !== experimentId
        ),
      };
    }),

  setSimulation: (simulation) =>
    set({
      simulation,
      currentEpoch: 0,
      isPlaying: false,
      error: null,
    }),

  setIsTraining: (isTraining) => set({ isTraining }),

  setLossSurface: (lossSurface) => set({ lossSurface }),

  setIsLoadingSurface: (isLoadingSurface) => set({ isLoadingSurface }),

  setLandscapeViewMode: (landscapeViewMode) => set({ landscapeViewMode }),

  setCurrentEpoch: (currentEpoch) =>
    set((state) => {
      const maxEpoch = computeMaxEpoch(state.simulation);
      const safeEpoch = Number.isFinite(currentEpoch)
        ? Math.max(0, Math.min(maxEpoch, Math.round(currentEpoch)))
        : 0;
      return { currentEpoch: safeEpoch };
    }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

  setError: (error) => set({ error }),

  clearError: () => set({ error: null }),

  resetToDefaultDemo: () =>
    set(() => ({
      backendStatus: 'idle',
      presets: MOCK_PRESETS,
      selectedPresetId: initialPreset.id,
      isPresetModalOpen: false,
      axisLabels: {
        xLabel: initialPreset.x_label,
        yLabel: initialPreset.y_label,
        xUnit: initialPreset.x_unit,
        yUnit: initialPreset.y_unit,
      },
      datasetParams: { ...initialPreset.default_dataset_params },
      dataset: initialDataset,
      isGeneratingDataset: false,
      initialW: initialPreset.default_initial_params.initial_w,
      initialB: initialPreset.default_initial_params.initial_b,
      epochs: initialPreset.default_initial_params.epochs,
      experiments: initialPreset.recommended_experiments.slice(0, 3),
      simulation: initialSimulation,
      lossSurface: initialSurface,
      isTraining: false,
      isLoadingSurface: false,
      landscapeViewMode: 'contour',
      currentEpoch: computeMaxEpoch(initialSimulation),
      isPlaying: false,
      playbackSpeed: 1,
      error: null,
      useMockFallback: true,
    })),
}));