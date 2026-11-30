import {
  DataPoint,
  DatasetGenerateRequest,
  DatasetGenerateResponse,
  EpochSnapshot,
  LossSurfaceRequest,
  LossSurfaceResponse,
  ScenarioPreset,
  SimulationStatus,
  StrategyType,
  TrainSimulationRequest,
  TrainSimulationResponse,
  TrajectoryResult,
} from '../domain/types';

function createSeededRandom(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 42;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function nextGaussian(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

export const MOCK_PRESETS: ScenarioPreset[] = [
  {
    id: 'server_latency_demo',
    name: 'Latencia de Servidores vs. Carga (Demo)',
    description:
      'Escenario calibrado de exposición: relación lineal entre carga del servidor y latencia de respuesta con ruido gaussiano.',
    x_label: 'Carga de Servidor',
    y_label: 'Latencia de Respuesta',
    x_unit: 'x100 req/s',
    y_unit: 'ms',
    default_dataset_params: {
      n_samples: 80,
      true_w: 2.5,
      true_b: 15.0,
      noise_std: 2.0,
      x_min: 0.0,
      x_max: 10.0,
      seed: 42,
    },
    default_initial_params: {
      initial_w: -2.0,
      initial_b: 0.0,
      epochs: 100,
    },
    recommended_experiments: [
      {
        id: 'exp_opt',
        label: 'Convergencia Óptima (α=0.018)',
        learning_rate: 0.018,
        strategy: 'optimal_gradient',
        angle_deviation_deg: 0.0,
      },
      {
        id: 'exp_div',
        label: 'Divergencia (α=0.055)',
        learning_rate: 0.055,
        strategy: 'optimal_gradient',
        angle_deviation_deg: 0.0,
      },
      {
        id: 'exp_sub',
        label: 'Espiral +60° (α=0.018)',
        learning_rate: 0.018,
        strategy: 'suboptimal_angle',
        angle_deviation_deg: 60.0,
      },
    ],
  },
  {
    id: 'users_ram',
    name: 'Consumo de RAM vs. Usuarios Activos',
    description:
      'Estima el consumo de memoria RAM en escala controlada sobre carga normalizada.',
    x_label: 'Carga Normalizada',
    y_label: 'Memoria RAM',
    x_unit: 'x100 req/s',
    y_unit: 'MB',
    default_dataset_params: {
      n_samples: 80,
      true_w: 6.0,
      true_b: 40.0,
      noise_std: 4.5,
      x_min: 0.0,
      x_max: 10.0,
      seed: 101,
    },
    default_initial_params: {
      initial_w: -1.5,
      initial_b: 10.0,
      epochs: 120,
    },
    recommended_experiments: [
      {
        id: 'exp_ram_opt',
        label: 'Gradiente Óptimo (α=0.015)',
        learning_rate: 0.015,
        strategy: 'optimal_gradient',
        angle_deviation_deg: 0.0,
      },
      {
        id: 'exp_ram_coord',
        label: 'Descenso por Coordenadas (α=0.015)',
        learning_rate: 0.015,
        strategy: 'coordinate_descent',
        angle_deviation_deg: 0.0,
      },
    ],
  },
  {
    id: 'traffic_cpu',
    name: 'Carga de CPU vs. Tráfico Entrante',
    description:
      'Relación lineal entre el volumen de tráfico y la ocupación de CPU.',
    x_label: 'Tráfico Normalizado',
    y_label: 'Carga CPU',
    x_unit: 'x100 req/s',
    y_unit: '%',
    default_dataset_params: {
      n_samples: 60,
      true_w: 8.5,
      true_b: 5.0,
      noise_std: 2.5,
      x_min: 0.0,
      x_max: 10.0,
      seed: 777,
    },
    default_initial_params: {
      initial_w: 0.0,
      initial_b: -10.0,
      epochs: 100,
    },
    recommended_experiments: [
      {
        id: 'exp_cpu_opt',
        label: 'Gradiente Directo (α=0.012)',
        learning_rate: 0.012,
        strategy: 'optimal_gradient',
        angle_deviation_deg: 0.0,
      },
    ],
  },
];

export function computeMseLoss(
  points: DataPoint[],
  w: number,
  b: number
): number {
  if (points.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < points.length; i += 1) {
    const err = w * points[i].x + b - points[i].y;
    sumSq += err * err;
  }
  return sumSq / points.length;
}

function computeLossAndGrad(
  points: DataPoint[],
  w: number,
  b: number
): { loss: number; dw: number; db: number; gradNorm: number } {
  const n = points.length;
  if (n === 0) {
    return { loss: 0, dw: 0, db: 0, gradNorm: 0 };
  }
  let sumSq = 0;
  let sumDw = 0;
  let sumDb = 0;
  for (let i = 0; i < n; i += 1) {
    const err = w * points[i].x + b - points[i].y;
    sumSq += err * err;
    sumDw += err * points[i].x;
    sumDb += err;
  }
  const loss = sumSq / n;
  const dw = (2.0 / n) * sumDw;
  const db = (2.0 / n) * sumDb;
  const gradNorm = Math.hypot(dw, db);
  return { loss, dw, db, gradNorm };
}

function computeStepDirection(
  strategy: StrategyType,
  epoch: number,
  dw: number,
  db: number,
  thetaDeg: number
): { stepW: number; stepB: number } {
  if (strategy === 'suboptimal_angle') {
    const thetaRad = (thetaDeg * Math.PI) / 180.0;
    const dOptW = -dw;
    const dOptB = -db;
    const cosT = Math.cos(thetaRad);
    const sinT = Math.sin(thetaRad);
    return {
      stepW: dOptW * cosT - dOptB * sinT,
      stepB: dOptW * sinT + dOptB * cosT,
    };
  }

  if (strategy === 'coordinate_descent') {
    if (epoch % 2 === 0) {
      return { stepW: -dw, stepB: 0.0 };
    }
    return { stepW: 0.0, stepB: -db };
  }

  return { stepW: -dw, stepB: -db };
}

export function generateMockDataset(
  req: DatasetGenerateRequest
): DatasetGenerateResponse {
  const nSamples = Math.max(10, Math.min(500, Math.round(req.n_samples)));
  const xMin = req.x_min ?? 0.0;
  const xMax = req.x_max ?? 10.0;
  const seedValue = req.seed ?? 42;
  const rng = createSeededRandom(seedValue);

  const points: DataPoint[] = [];
  let sumX = 0;
  let sumY = 0;

  for (let i = 0; i < nSamples; i += 1) {
    const x = xMin + rng() * (xMax - xMin);
    const noise = nextGaussian(rng) * req.noise_std;
    const y = req.true_w * x + req.true_b + noise;
    points.push({
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
    });
    sumX += x;
    sumY += y;
  }

  const xMean = sumX / nSamples;
  const yMean = sumY / nSamples;

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < nSamples; i += 1) {
    const dx = points[i].x - xMean;
    const dy = points[i].y - yMean;
    numerator += dx * dy;
    denominator += dx * dx;
  }

  const wOpt = denominator !== 0 ? numerator / denominator : req.true_w;
  const bOpt = yMean - wOpt * xMean;
  const minLoss = computeMseLoss(points, wOpt, bOpt);

  return {
    dataset_id: `ds_mock_${Math.abs(seedValue)}_${nSamples}`,
    points,
    analytical_optimum: {
      w_opt: Number(wOpt.toFixed(6)),
      b_opt: Number(bOpt.toFixed(6)),
      min_loss: Number(minLoss.toFixed(6)),
    },
    metadata: {
      n_samples: nSamples,
      seed: req.seed ?? null,
      x_mean: Number(xMean.toFixed(6)),
      y_mean: Number(yMean.toFixed(6)),
    },
  };
}

export function runMockSimulation(
  req: TrainSimulationRequest,
  optimum?: { w_opt: number; b_opt: number }
): TrainSimulationResponse {
  const maxEpochs = Math.max(10, Math.min(1000, Math.round(req.epochs)));
  const experiments = req.experiments.slice(0, 3);

  let wRef = optimum?.w_opt;
  let bRef = optimum?.b_opt;
  if (wRef === undefined || bRef === undefined) {
    let sumX = 0;
    let sumY = 0;
    for (const p of req.points) {
      sumX += p.x;
      sumY += p.y;
    }
    const xMean = req.points.length > 0 ? sumX / req.points.length : 0;
    const yMean = req.points.length > 0 ? sumY / req.points.length : 0;
    let num = 0;
    let den = 0;
    for (const p of req.points) {
      num += (p.x - xMean) * (p.y - yMean);
      den += (p.x - xMean) * (p.x - xMean);
    }
    wRef = den !== 0 ? num / den : 0;
    bRef = yMean - wRef * xMean;
  }

  const results: TrajectoryResult[] = experiments.map((exp) => {
    let w = req.initial_w;
    let b = req.initial_b;
    let status: SimulationStatus = 'max_epochs_reached';
    let convergenceEpoch: number | null = null;
    let divergenceEpoch: number | null = null;
    let prevLoss = Number.POSITIVE_INFINITY;
    let smallChangeStreak = 0;
    const history: EpochSnapshot[] = [];
    const thetaDeg = exp.angle_deviation_deg ?? 0;

    for (let t = 0; t < maxEpochs; t += 1) {
      const { loss, dw, db, gradNorm } = computeLossAndGrad(
        req.points,
        w,
        b
      );

      history.push({
        epoch: t,
        w,
        b,
        loss,
        grad_w: dw,
        grad_b: db,
        grad_norm: gradNorm,
      });

      const isNonFinite =
        !Number.isFinite(loss) ||
        !Number.isFinite(w) ||
        !Number.isFinite(b) ||
        !Number.isFinite(gradNorm);

      if (isNonFinite || loss > 1e9) {
        status = 'diverged';
        divergenceEpoch = t;
        break;
      }

      if (gradNorm < 1e-4) {
        status = 'converged';
        convergenceEpoch = t;
        break;
      }

      if (Math.abs(loss - prevLoss) < 1e-6) {
        smallChangeStreak += 1;
      } else {
        smallChangeStreak = 0;
      }

      if (smallChangeStreak >= 5) {
        status = 'converged';
        convergenceEpoch = t;
        break;
      }

      prevLoss = loss;

      const { stepW, stepB } = computeStepDirection(
        exp.strategy,
        t,
        dw,
        db,
        thetaDeg
      );
      w = w + exp.learning_rate * stepW;
      b = b + exp.learning_rate * stepB;
    }

    const lastSnap = history[history.length - 1] ?? {
      epoch: 0,
      w: req.initial_w,
      b: req.initial_b,
      loss: computeMseLoss(req.points, req.initial_w, req.initial_b),
      grad_norm: 0,
    };

    const rawDist =
      Number.isFinite(lastSnap.w) && Number.isFinite(lastSnap.b)
        ? Math.hypot(lastSnap.w - wRef, lastSnap.b - bRef)
        : Number.MAX_VALUE;

    return {
      experiment_id: exp.id,
      label: exp.label,
      status,
      final_w: lastSnap.w,
      final_b: lastSnap.b,
      final_loss: lastSnap.loss,
      convergence_epoch: convergenceEpoch,
      divergence_epoch: divergenceEpoch,
      distance_to_optimum: Number.isFinite(rawDist)
        ? Number(rawDist.toFixed(6))
        : 1e12,
      history,
    };
  });

  return {
    simulation_id: `sim_mock_${Date.now()}`,
    results,
  };
}

export function generateMockLossSurface(
  req: LossSurfaceRequest
): LossSurfaceResponse {
  const gridSize = Math.max(15, Math.min(60, Math.round(req.grid_size ?? 40)));
  const wMin = req.w_min;
  const wMax = req.w_max > wMin ? req.w_max : wMin + 1;
  const bMin = req.b_min;
  const bMax = req.b_max > bMin ? req.b_max : bMin + 1;

  const wAxis: number[] = [];
  const bAxis: number[] = [];

  for (let col = 0; col < gridSize; col += 1) {
    const ratio = gridSize > 1 ? col / (gridSize - 1) : 0;
    wAxis.push(wMin + ratio * (wMax - wMin));
  }

  for (let row = 0; row < gridSize; row += 1) {
    const ratio = gridSize > 1 ? row / (gridSize - 1) : 0;
    bAxis.push(bMin + ratio * (bMax - bMin));
  }

  let minLossInGrid = Number.POSITIVE_INFINITY;
  let maxLossInGrid = Number.NEGATIVE_INFINITY;

  const lossMatrix: number[][] = bAxis.map((bVal) =>
    wAxis.map((wVal) => {
      const loss = computeMseLoss(req.points, wVal, bVal);
      const safeLoss = Number.isFinite(loss) ? Math.min(loss, 1e9) : 1e9;
      if (safeLoss < minLossInGrid) minLossInGrid = safeLoss;
      if (safeLoss > maxLossInGrid) maxLossInGrid = safeLoss;
      return safeLoss;
    })
  );

  return {
    w_axis: wAxis,
    b_axis: bAxis,
    loss_matrix: lossMatrix,
    min_loss_in_grid: Number.isFinite(minLossInGrid) ? minLossInGrid : 0,
    max_loss_in_grid: Number.isFinite(maxLossInGrid) ? maxLossInGrid : 0,
  };
}