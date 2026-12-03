"""Núcleo matemático puro (Python + NumPy) del proyecto MNML."""

from app.domain.dataset_generator import compute_ols_optimum, generate_dataset
from app.domain.entities import (
    AnalyticalOptimum,
    Dataset,
    DatasetConfig,
    EpochSnapshot,
    ExperimentConfig,
    GeneratedDataset,
    LossSurfaceGrid,
    NeuronParams,
    SimulationSetup,
    Strategy,
    SurfaceBounds,
    TrainingStatus,
    TrajectoryResult,
)
from app.domain.errors import DomainError, InvalidParameterError, NumericalInstabilityError
from app.domain.gradient_descent import (
    DIVERGENCE_LOSS_THRESHOLD,
    GRAD_NORM_TOLERANCE,
    LOSS_DELTA_TOLERANCE,
    LOSS_STAGNATION_PATIENCE,
    MAX_ANGLE_DEVIATION_DEG,
    compute_step_direction,
    run_gradient_descent,
)
from app.domain.loss_function import (
    compute_analytical_gradient,
    compute_loss_and_gradient,
    compute_mse_loss,
    predict,
)
from app.domain.loss_surface import compute_loss_surface
from app.domain.numerics import ensure_finite, is_all_finite

__all__ = [
    "AnalyticalOptimum",
    "DIVERGENCE_LOSS_THRESHOLD",
    "Dataset",
    "DatasetConfig",
    "DomainError",
    "EpochSnapshot",
    "ExperimentConfig",
    "GRAD_NORM_TOLERANCE",
    "GeneratedDataset",
    "InvalidParameterError",
    "LOSS_DELTA_TOLERANCE",
    "LOSS_STAGNATION_PATIENCE",
    "LossSurfaceGrid",
    "MAX_ANGLE_DEVIATION_DEG",
    "NeuronParams",
    "NumericalInstabilityError",
    "SimulationSetup",
    "Strategy",
    "SurfaceBounds",
    "TrainingStatus",
    "TrajectoryResult",
    "compute_analytical_gradient",
    "compute_loss_and_gradient",
    "compute_loss_surface",
    "compute_mse_loss",
    "compute_ols_optimum",
    "compute_step_direction",
    "ensure_finite",
    "generate_dataset",
    "is_all_finite",
    "predict",
    "run_gradient_descent",
]
