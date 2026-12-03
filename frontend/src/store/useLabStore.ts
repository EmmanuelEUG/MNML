import { create } from 'zustand';
import type {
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

function computeMaxEpoch(sim: TrainSimulationResponse | null): number {
  if (!sim || sim.results.length === 0) return 0;
  let maxEpoch = 0;
  for (const traj of sim.results) {
    const lastEpoch = traj.history[traj.history.length - 1]?.epoch ?? 0;
    if (lastEpoch > maxEpoch) {
      maxEpoch = lastEpoch;
    }
  }
  return Math.max(0, maxEpoch);
}

const EMPTY_AXIS_LABELS: ActiveAxisLabels = {
  xLabel: 'Variable X',
  yLabel: 'Variable Y',
  xUnit: '',
  yUnit: '',
};

const EMPTY_DATASET_PARAMS: DatasetGenerateRequest = {
  n_samples: 80,
  true_w: 2.5,
  true_b: 15.0,
  noise_std: 2.0,
  x_min: 0.0,
  x_max: 10.0,
  seed: 42,
};

export interface LabStoreState {
  // Conexión y catálogo
  backendStatus: BackendConnectionStatus;
  isInitializing: boolean;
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

  // Acciones mutadoras inmutables
  setBackendStatus: (status: BackendConnectionStatus) => void;
  setIsInitializing: (loading: boolean) => void;
  setPresets: (presets: ScenarioPreset[]) => void;
  setPresetModalOpen: (isOpen: boolean) => void;
  applyPresetParams: (preset: ScenarioPreset) => void;
  updateDatasetParams: (patch: Partial<DatasetGenerateRequest>) => void;
  setDataset: (dataset: DatasetGenerateResponse | null) => void;
  setIsGeneratingDataset: (loading: boolean) => void;
  updateInitialParams: (
    patch: Partial<{ initialW: number; initialB: number; epochs: number }>
  ) => void;
  setExperiments: (experiments: ExperimentConfig[]) => void;
  upsertExperiment: (experiment: ExperimentConfig) => void;
  removeExperiment: (experimentId: string) => void;
  setSimulation: (
    simulation: TrainSimulationResponse | null,
    options?: { jumpToEnd?: boolean }
  ) => void;
  setIsTraining: (loading: boolean) => void;
  setLossSurface: (surface: LossSurfaceResponse | null) => void;
  setIsLoadingSurface: (loading: boolean) => void;
  setLandscapeViewMode: (mode: LandscapeViewMode) => void;
  setCurrentEpoch: (epoch: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  setError: (error: AppError | null) => void;
  clearError: () => void;
}

export const useLabStore = create<LabStoreState>((set) => ({
  backendStatus: 'idle',
  isInitializing: true,
  presets: [],
  selectedPresetId: null,
  isPresetModalOpen: false,
  axisLabels: { ...EMPTY_AXIS_LABELS },

  datasetParams: { ...EMPTY_DATASET_PARAMS },
  dataset: null,
  isGeneratingDataset: false,

  initialW: -2.0,
  initialB: 0.0,
  epochs: 150,
  experiments: [],

  simulation: null,
  lossSurface: null,
  isTraining: false,
  isLoadingSurface: false,
  landscapeViewMode: 'contour',

  currentEpoch: 0,
  isPlaying: false,
  playbackSpeed: 1,

  error: null,

  setBackendStatus: (backendStatus) => set({ backendStatus }),
  setIsInitializing: (isInitializing) => set({ isInitializing }),
  setPresets: (presets) => set({ presets }),
  setPresetModalOpen: (isPresetModalOpen) => set({ isPresetModalOpen }),

  applyPresetParams: (preset) =>
    set({
      selectedPresetId: preset.id,
      isPresetModalOpen: false,
      axisLabels: {
        xLabel: preset.x_label,
        yLabel: preset.y_label,
        xUnit: preset.x_unit,
        yUnit: preset.y_unit,
      },
      datasetParams: { ...preset.default_dataset_params },
      initialW: preset.default_initial_params.initial_w,
      initialB: preset.default_initial_params.initial_b,
      epochs: preset.default_initial_params.epochs,
      experiments: preset.recommended_experiments
        .slice(0, 3)
        .map((exp) => ({ ...exp })),
      isPlaying: false,
      error: null,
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

  setIsGeneratingDataset: (isGeneratingDataset) => set({ isGeneratingDataset }),

  updateInitialParams: (patch) =>
    set((state) => ({
      initialW: patch.initialW !== undefined ? patch.initialW : state.initialW,
      initialB: patch.initialB !== undefined ? patch.initialB : state.initialB,
      epochs: patch.epochs !== undefined ? patch.epochs : state.epochs,
    })),

  setExperiments: (experiments) => set({ experiments: experiments.slice(0, 3) }),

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

  setSimulation: (simulation, options) =>
    set({
      simulation,
      currentEpoch: options?.jumpToEnd ? computeMaxEpoch(simulation) : 0,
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
}));
