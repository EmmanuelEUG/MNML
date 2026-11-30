// ============================================================================
// 1. Contratos API REST (/api/v1/*) · MNML (OpenAPI 3.1)
// ============================================================================

export interface HealthResponse {
  status: 'ok' | string;
  service: string;
  version: string;
}

export interface DatasetGenerateRequest {
  n_samples: number;
  true_w: number;
  true_b: number;
  noise_std: number;
  x_min?: number;
  x_max?: number;
  seed?: number | null;
}

export interface DataPoint {
  x: number;
  y: number;
}

export interface AnalyticalOptimum {
  w_opt: number;
  b_opt: number;
  min_loss: number;
}

export interface DatasetMetadata {
  n_samples: number;
  seed: number | null;
  x_mean: number;
  y_mean: number;
}

export interface DatasetGenerateResponse {
  dataset_id: string;
  points: DataPoint[];
  analytical_optimum: AnalyticalOptimum;
  metadata: DatasetMetadata;
}

export type StrategyType =
  | 'optimal_gradient'
  | 'suboptimal_angle'
  | 'coordinate_descent';

export interface ExperimentConfig {
  id: string;
  label: string;
  learning_rate: number;
  strategy: StrategyType;
  angle_deviation_deg?: number;
}

export interface TrainSimulationRequest {
  points: DataPoint[];
  initial_w: number;
  initial_b: number;
  epochs: number;
  experiments: ExperimentConfig[];
}

export interface EpochSnapshot {
  epoch: number;
  w: number;
  b: number;
  loss: number;
  grad_w?: number;
  grad_b?: number;
  grad_norm: number;
}

export type SimulationStatus =
  | 'converged'
  | 'diverged'
  | 'max_epochs_reached';

export interface TrajectoryResult {
  experiment_id: string;
  label: string;
  status: SimulationStatus;
  final_w: number;
  final_b: number;
  final_loss: number;
  convergence_epoch: number | null;
  divergence_epoch: number | null;
  distance_to_optimum: number;
  history: EpochSnapshot[];
}

export interface TrainSimulationResponse {
  simulation_id: string;
  results: TrajectoryResult[];
}

export interface LossSurfaceRequest {
  points: DataPoint[];
  w_min: number;
  w_max: number;
  b_min: number;
  b_max: number;
  grid_size?: number;
}

export interface LossSurfaceResponse {
  w_axis: number[];
  b_axis: number[];
  loss_matrix: number[][];
  min_loss_in_grid: number;
  max_loss_in_grid: number;
}

export interface PresetInitialParams {
  initial_w: number;
  initial_b: number;
  epochs: number;
}

export interface RecommendedExperiment {
  id: string;
  label: string;
  learning_rate: number;
  strategy: StrategyType;
  angle_deviation_deg?: number;
}

export interface ScenarioPreset {
  id: string;
  name: string;
  description: string;
  x_label: string;
  y_label: string;
  x_unit: string;
  y_unit: string;
  default_dataset_params: Required<Omit<DatasetGenerateRequest, 'seed'>> & {
    seed: number | null;
  };
  default_initial_params: PresetInitialParams;
  recommended_experiments: RecommendedExperiment[];
}

export type PresetsResponse = ScenarioPreset[];

// ============================================================================
// 2. Errores HTTP Estandarizados (400, 422, 500 y Red)
// ============================================================================

export interface DomainOrServerErrorBody {
  error: string;
  message: string;
  details?: string | Record<string, unknown> | null;
}

export interface ValidationErrorItem {
  loc: Array<string | number>;
  msg: string;
  type: string;
}

export interface HttpValidationErrorBody {
  detail: ValidationErrorItem[];
}

export type ApiErrorKind =
  | 'bad_request'
  | 'validation_error'
  | 'server_error'
  | 'network_error'
  | 'unknown_error';

export interface AppError {
  kind: ApiErrorKind;
  status?: number;
  code?: string;
  message: string;
  fieldErrors?: Record<string, string>;
  details?: unknown;
}

// ============================================================================
// 3. Estado de UI, Reproductor y Visualización (MVVM Reactivo)
// ============================================================================

export type BackendConnectionStatus = 'idle' | 'checking' | 'online' | 'offline';

export type LandscapeViewMode = 'contour' | 'surface3d';

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;

export interface PlaybackState {
  currentEpoch: number;
  maxEpochAvailable: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
}

export interface ActiveAxisLabels {
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
}

export interface ActiveSnapshotAtEpoch {
  experimentId: string;
  label: string;
  status: SimulationStatus;
  isDivergedAtOrBeforeEpoch: boolean;
  divergenceEpoch: number | null;
  epochIndexUsed: number;
  snapshot: EpochSnapshot;
  isFiniteValues: boolean;
}