"""Módulo de Cálculo Vectorial y Optimización desde cero (Python + NumPy puro).

Modela una neurona artificial lineal y_hat = w * x + b mediante el campo escalar
de pérdida MSE L(w, b), su gradiente analítico ∇L(w, b), su matriz Hessiana H,
derivadas direccionales D_u L(w, b), solución estacionaria analítica (OLS),
superficies de pérdida y trayectorias de Descenso del Gradiente.

Cero dependencias de librerías de Machine Learning (prohibido scikit-learn,
scipy.optimize, TensorFlow o PyTorch).
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
import math
from typing import Sequence

import numpy as np

MAX_ANGLE_DEVIATION_DEG = 85.0
DIVERGENCE_LOSS_THRESHOLD = 1e9
GRAD_NORM_TOLERANCE = 1e-4
LOSS_DELTA_TOLERANCE = 1e-6
LOSS_STAGNATION_PATIENCE = 5
MIN_X_VARIANCE_SUM = 1e-12


class Strategy(str, Enum):
    OPTIMAL_GRADIENT = "optimal_gradient"
    SUBOPTIMAL_ANGLE = "suboptimal_angle"
    COORDINATE_DESCENT = "coordinate_descent"


class TrainingStatus(str, Enum):
    CONVERGED = "converged"
    DIVERGED = "diverged"
    MAX_EPOCHS_REACHED = "max_epochs_reached"


@dataclass(frozen=True)
class DatasetConfig:
    n_samples: int
    true_w: float
    true_b: float
    noise_std: float
    x_min: float = 0.0
    x_max: float = 10.0
    seed: int | None = None


@dataclass(frozen=True)
class Dataset:
    x: np.ndarray
    y: np.ndarray

    @property
    def size(self) -> int:
        return int(self.x.shape[0])

    @property
    def x_mean(self) -> float:
        return float(np.mean(self.x))

    @property
    def y_mean(self) -> float:
        return float(np.mean(self.y))


@dataclass(frozen=True)
class AnalyticalOptimum:
    w_opt: float
    b_opt: float
    min_loss: float


@dataclass(frozen=True)
class HessianAnalysis:
    h_ww: float
    h_wb: float
    h_bb: float
    determinant: float
    trace: float
    lambda_min: float
    lambda_max: float
    condition_number: float
    critical_learning_rate: float


@dataclass(frozen=True)
class ExperimentConfig:
    id: str
    label: str
    learning_rate: float
    strategy: Strategy = Strategy.OPTIMAL_GRADIENT
    angle_deviation_deg: float = 0.0


@dataclass(frozen=True)
class EpochSnapshot:
    epoch: int
    w: float
    b: float
    loss: float
    grad_w: float
    grad_b: float
    grad_norm: float


@dataclass(frozen=True)
class TrajectoryResult:
    experiment_id: str
    label: str
    status: TrainingStatus
    history: tuple[EpochSnapshot, ...]
    convergence_epoch: int | None
    divergence_epoch: int | None
    distance_to_optimum: float

    @property
    def final(self) -> EpochSnapshot:
        return self.history[-1]


@dataclass(frozen=True)
class ScenarioSpec:
    id: str
    name: str
    x_label: str
    y_label: str
    x_unit: str
    y_unit: str
    dataset_config: DatasetConfig
    initial_w: float
    initial_b: float
    epochs: int
    experiments: tuple[ExperimentConfig, ...]


@dataclass(frozen=True)
class SurfaceGrid:
    w_axis: np.ndarray
    b_axis: np.ndarray
    loss_matrix: np.ndarray
    grad_w_matrix: np.ndarray
    grad_b_matrix: np.ndarray


def predict(x: np.ndarray, w: float, b: float) -> np.ndarray:
    """Neurona lineal: y_hat = w * x + b."""
    return w * x + b


def compute_mse_loss(dataset: Dataset, w: float, b: float) -> float:
    """Campo escalar MSE: L(w, b) = (1/N) * sum((w*x_i + b - y_i)^2)."""
    with np.errstate(over="ignore", invalid="ignore"):
        residuals = predict(dataset.x, w, b) - dataset.y
        return float(np.mean(residuals * residuals))


def compute_loss_and_gradient(
    dataset: Dataset, w: float, b: float
) -> tuple[float, float, float, float]:
    """Evalúa L(w, b) y el vector gradiente ∇L = (∂L/∂w, ∂L/∂b) con su norma L2."""
    with np.errstate(over="ignore", invalid="ignore"):
        residuals = predict(dataset.x, w, b) - dataset.y
        n = dataset.size
        loss = float(np.dot(residuals, residuals) / n)
        factor = 2.0 / n
        grad_w = float(factor * np.dot(residuals, dataset.x))
        grad_b = float(factor * np.sum(residuals))
        grad_norm = (
            math.hypot(grad_w, grad_b)
            if (math.isfinite(grad_w) and math.isfinite(grad_b))
            else float("inf")
        )
        return loss, grad_w, grad_b, grad_norm


def compute_directional_derivative(
    grad_w: float, grad_b: float, angle_from_neg_grad_deg: float
) -> float:
    """Derivada direccional D_u L = ∇L · û para û rotado θ respecto a -∇L/||∇L||."""
    norm = math.hypot(grad_w, grad_b)
    if norm == 0.0:
        return 0.0
    theta = math.radians(angle_from_neg_grad_deg)
    u_opt_w = -grad_w / norm
    u_opt_b = -grad_b / norm
    u_w = u_opt_w * math.cos(theta) - u_opt_b * math.sin(theta)
    u_b = u_opt_w * math.sin(theta) + u_opt_b * math.cos(theta)
    return grad_w * u_w + grad_b * u_b


def compute_ols_optimum(dataset: Dataset) -> AnalyticalOptimum:
    """Punto estacionario único ∇L(w*, b*) = 0 mediante Mínimos Cuadrados Ordinarios."""
    x_mean = dataset.x_mean
    y_mean = dataset.y_mean
    dx = dataset.x - x_mean
    dy = dataset.y - y_mean
    denom = float(np.dot(dx, dx))
    if denom <= MIN_X_VARIANCE_SUM:
        raise ValueError("La varianza de x es nula; no existe óptimo OLS único.")
    w_opt = float(np.dot(dx, dy)) / denom
    b_opt = y_mean - w_opt * x_mean
    min_loss = compute_mse_loss(dataset, w_opt, b_opt)
    return AnalyticalOptimum(w_opt=w_opt, b_opt=b_opt, min_loss=min_loss)


def compute_hessian_analysis(dataset: Dataset) -> HessianAnalysis:
    """Matriz Hessiana H = ∇²L(w, b), autovalores, número de condición κ y α crítico."""
    h_ww = float(2.0 * np.mean(dataset.x * dataset.x))
    h_wb = float(2.0 * np.mean(dataset.x))
    h_bb = 2.0
    trace = h_ww + h_bb
    determinant = h_ww * h_bb - h_wb * h_wb
    discriminant = max(0.0, (h_ww - h_bb) ** 2 + 4.0 * h_wb * h_wb)
    root = math.sqrt(discriminant)
    lambda_max = 0.5 * (trace + root)
    lambda_min = 0.5 * (trace - root)
    condition_number = lambda_max / lambda_min if lambda_min > 0 else float("inf")
    critical_lr = 2.0 / lambda_max if lambda_max > 0 else float("inf")
    return HessianAnalysis(
        h_ww=h_ww,
        h_wb=h_wb,
        h_bb=h_bb,
        determinant=determinant,
        trace=trace,
        lambda_min=lambda_min,
        lambda_max=lambda_max,
        condition_number=condition_number,
        critical_learning_rate=critical_lr,
    )


def generate_dataset(config: DatasetConfig) -> tuple[Dataset, AnalyticalOptimum]:
    """Genera datos sintéticos reproducibles y = true_w * x + true_b + ε, ε ~ N(0, σ²)."""
    rng = np.random.default_rng(config.seed)
    x = rng.uniform(config.x_min, config.x_max, size=config.n_samples).astype(float)
    noise = (
        rng.normal(0.0, config.noise_std, size=config.n_samples).astype(float)
        if config.noise_std > 0.0
        else np.zeros(config.n_samples, dtype=float)
    )
    y = config.true_w * x + config.true_b + noise
    dataset = Dataset(x=x, y=y)
    optimum = compute_ols_optimum(dataset)
    return dataset, optimum


def compute_step_direction(
    strategy: Strategy,
    epoch: int,
    grad_w: float,
    grad_b: float,
    angle_deviation_deg: float,
) -> tuple[float, float]:
    """Dirección de descenso d = (d_w, d_b) para las 3 estrategias comparativas."""
    neg_gw = -grad_w
    neg_gb = -grad_b
    if strategy is Strategy.OPTIMAL_GRADIENT:
        return neg_gw, neg_gb
    if strategy is Strategy.SUBOPTIMAL_ANGLE:
        theta = math.radians(angle_deviation_deg)
        cos_t = math.cos(theta)
        sin_t = math.sin(theta)
        return (
            neg_gw * cos_t - neg_gb * sin_t,
            neg_gw * sin_t + neg_gb * cos_t,
        )
    if strategy is Strategy.COORDINATE_DESCENT:
        return (neg_gw, 0.0) if epoch % 2 == 0 else (0.0, neg_gb)
    raise ValueError(f"Estrategia no soportada: {strategy}")


def run_gradient_descent(
    dataset: Dataset,
    optimum: AnalyticalOptimum,
    initial_w: float,
    initial_b: float,
    max_epochs: int,
    experiment: ExperimentConfig,
) -> TrajectoryResult:
    """Ejecuta Descenso del Gradiente desde (w0, b0) con guardas RN-04, RN-05 y RN-06."""
    w = float(initial_w)
    b = float(initial_b)
    lr = float(experiment.learning_rate)

    history: list[EpochSnapshot] = []
    status = TrainingStatus.MAX_EPOCHS_REACHED
    convergence_epoch: int | None = None
    divergence_epoch: int | None = None
    prev_loss: float | None = None
    stagnation_streak = 0

    for epoch in range(max_epochs + 1):
        loss, grad_w, grad_b, grad_norm = compute_loss_and_gradient(dataset, w, b)
        if not all(math.isfinite(v) for v in (w, b, loss, grad_w, grad_b, grad_norm)):
            status = TrainingStatus.DIVERGED
            divergence_epoch = history[-1].epoch if history else 0
            break

        history.append(
            EpochSnapshot(
                epoch=epoch,
                w=w,
                b=b,
                loss=loss,
                grad_w=grad_w,
                grad_b=grad_b,
                grad_norm=grad_norm,
            )
        )

        if loss > DIVERGENCE_LOSS_THRESHOLD:
            status = TrainingStatus.DIVERGED
            divergence_epoch = epoch
            break

        if grad_norm < GRAD_NORM_TOLERANCE:
            status = TrainingStatus.CONVERGED
            convergence_epoch = epoch
            break

        if prev_loss is not None and abs(loss - prev_loss) < LOSS_DELTA_TOLERANCE:
            stagnation_streak += 1
            if stagnation_streak >= LOSS_STAGNATION_PATIENCE:
                status = TrainingStatus.CONVERGED
                convergence_epoch = epoch
                break
        else:
            stagnation_streak = 0

        prev_loss = loss
        if epoch == max_epochs:
            break

        d_w, d_b = compute_step_direction(
            experiment.strategy, epoch, grad_w, grad_b, experiment.angle_deviation_deg
        )
        next_w = w + lr * d_w
        next_b = b + lr * d_b
        if not (math.isfinite(next_w) and math.isfinite(next_b)):
            status = TrainingStatus.DIVERGED
            divergence_epoch = epoch
            break
        w, b = next_w, next_b

    final = history[-1]
    distance = math.hypot(final.w - optimum.w_opt, final.b - optimum.b_opt)
    return TrajectoryResult(
        experiment_id=experiment.id,
        label=experiment.label,
        status=status,
        history=tuple(history),
        convergence_epoch=convergence_epoch,
        divergence_epoch=divergence_epoch,
        distance_to_optimum=distance,
    )


def compute_loss_surface_and_field(
    dataset: Dataset,
    w_min: float,
    w_max: float,
    b_min: float,
    b_max: float,
    grid_size: int = 60,
) -> SurfaceGrid:
    """Evalúa la malla vectorizada L(w, b) y su campo vectorial gradiente (∂L/∂w, ∂L/∂b)."""
    w_axis = np.linspace(w_min, w_max, grid_size, dtype=float)
    b_axis = np.linspace(b_min, b_max, grid_size, dtype=float)
    w_grid, b_grid = np.meshgrid(w_axis, b_axis)

    preds = w_grid[..., np.newaxis] * dataset.x + b_grid[..., np.newaxis]
    residuals = preds - dataset.y
    loss_matrix = np.mean(residuals * residuals, axis=-1)
    factor = 2.0 / dataset.size
    grad_w_matrix = factor * np.sum(residuals * dataset.x, axis=-1)
    grad_b_matrix = factor * np.sum(residuals, axis=-1)

    return SurfaceGrid(
        w_axis=w_axis,
        b_axis=b_axis,
        loss_matrix=loss_matrix,
        grad_w_matrix=grad_w_matrix,
        grad_b_matrix=grad_b_matrix,
    )


def get_calibrated_scenarios() -> tuple[ScenarioSpec, ...]:
    """Escenarios calibrados idénticos a los expuestos por GET /api/v1/presets."""
    return (
        ScenarioSpec(
            id="server_latency",
            name="Latencia de Servidores vs Concurrencia",
            x_label="Carga de Servidor",
            y_label="Latencia",
            x_unit="×100 req/s",
            y_unit="ms",
            dataset_config=DatasetConfig(
                n_samples=80, true_w=2.5, true_b=15.0, noise_std=2.0,
                x_min=0.0, x_max=10.0, seed=42,
            ),
            initial_w=-2.0,
            initial_b=0.0,
            epochs=150,
            experiments=(
                ExperimentConfig("exp_opt", "Óptimo (-∇L, α=0.02)", 0.02, Strategy.OPTIMAL_GRADIENT, 0.0),
                ExperimentConfig("exp_div", "α Excesiva (α=0.055)", 0.055, Strategy.OPTIMAL_GRADIENT, 0.0),
                ExperimentConfig("exp_sub", "Dirección Desviada (+60°)", 0.02, Strategy.SUBOPTIMAL_ANGLE, 60.0),
            ),
        ),
        ScenarioSpec(
            id="users_ram",
            name="Consumo de RAM vs Usuarios Activos",
            x_label="Usuarios Activos",
            y_label="Memoria RAM",
            x_unit="×100 usuarios",
            y_unit="MB",
            dataset_config=DatasetConfig(
                n_samples=80, true_w=6.0, true_b=40.0, noise_std=3.5,
                x_min=0.0, x_max=10.0, seed=101,
            ),
            initial_w=-1.5,
            initial_b=10.0,
            epochs=150,
            experiments=(
                ExperimentConfig("exp_ram_opt", "Gradiente Óptimo (α=0.02)", 0.02, Strategy.OPTIMAL_GRADIENT, 0.0),
                ExperimentConfig("exp_ram_slow", "α Muy Baja (α=0.0015)", 0.0015, Strategy.OPTIMAL_GRADIENT, 0.0),
                ExperimentConfig("exp_ram_coord", "Descenso por Coordenadas", 0.02, Strategy.COORDINATE_DESCENT, 0.0),
            ),
        ),
        ScenarioSpec(
            id="traffic_cpu",
            name="Carga de CPU vs Tráfico Entrante",
            x_label="Tráfico de Red",
            y_label="Carga CPU",
            x_unit="GB/s",
            y_unit="%",
            dataset_config=DatasetConfig(
                n_samples=60, true_w=8.5, true_b=5.0, noise_std=2.5,
                x_min=0.0, x_max=10.0, seed=777,
            ),
            initial_w=0.0,
            initial_b=-10.0,
            epochs=150,
            experiments=(
                ExperimentConfig("exp_cpu_opt", "Gradiente Directo (α=0.02)", 0.02, Strategy.OPTIMAL_GRADIENT, 0.0),
                ExperimentConfig("exp_cpu_sub", "Dirección Desviada (-65°)", 0.02, Strategy.SUBOPTIMAL_ANGLE, -65.0),
            ),
        ),
    )


def compute_centered_isotropic_benchmark() -> tuple[
    Dataset, AnalyticalOptimum, HessianAnalysis, tuple[TrajectoryResult, ...]
]:
    """Escenario centrado x ∈ [-3, 3] para demostrar la convergencia estricta de -∇L frente a θ."""
    cfg = DatasetConfig(
        n_samples=80, true_w=2.5, true_b=15.0, noise_std=2.0,
        x_min=-3.0, x_max=3.0, seed=42,
    )
    dataset, optimum = generate_dataset(cfg)
    hessian = compute_hessian_analysis(dataset)
    experiments: Sequence[ExperimentConfig] = (
        ExperimentConfig("iso_opt", "Óptimo (-∇L, α=0.05)", 0.05, Strategy.OPTIMAL_GRADIENT, 0.0),
        ExperimentConfig("iso_sub", "Desviado (+60°, α=0.05)", 0.05, Strategy.SUBOPTIMAL_ANGLE, 60.0),
        ExperimentConfig("iso_coord", "Coordenadas (α=0.05)", 0.05, Strategy.COORDINATE_DESCENT, 0.0),
    )
    results = tuple(
        run_gradient_descent(dataset, optimum, -2.0, 0.0, 150, exp)
        for exp in experiments
    )
    return dataset, optimum, hessian, results
