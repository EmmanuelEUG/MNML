"""Entidades inmutables y enumeraciones del dominio matemático MNML."""

from dataclasses import dataclass
from enum import Enum

import numpy as np

from app.domain.errors import InvalidParameterError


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

    def __post_init__(self) -> None:
        if self.x.ndim != 1 or self.y.ndim != 1:
            raise InvalidParameterError("Los vectores x e y deben ser unidimensionales.")
        if self.x.shape[0] != self.y.shape[0]:
            raise InvalidParameterError("Los vectores x e y deben tener la misma longitud.")
        if self.x.shape[0] < 2:
            raise InvalidParameterError("El dataset debe contener al menos 2 puntos.")
        if not (np.all(np.isfinite(self.x)) and np.all(np.isfinite(self.y))):
            raise InvalidParameterError("Todos los puntos del dataset deben ser números finitos.")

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
class GeneratedDataset:
    config: DatasetConfig
    dataset: Dataset
    optimum: AnalyticalOptimum


@dataclass(frozen=True)
class NeuronParams:
    w: float
    b: float


@dataclass(frozen=True)
class ExperimentConfig:
    id: str
    label: str
    learning_rate: float
    strategy: Strategy = Strategy.OPTIMAL_GRADIENT
    angle_deviation_deg: float = 0.0


@dataclass(frozen=True)
class SimulationSetup:
    dataset: Dataset
    start: NeuronParams
    max_epochs: int
    optimum: AnalyticalOptimum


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
class SurfaceBounds:
    w_min: float
    w_max: float
    b_min: float
    b_max: float


@dataclass(frozen=True)
class LossSurfaceGrid:
    w_axis: np.ndarray
    b_axis: np.ndarray
    loss_matrix: np.ndarray
    min_loss: float
    max_loss: float
