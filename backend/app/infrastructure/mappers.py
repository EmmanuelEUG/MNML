"""Traducción entre DTOs (Pydantic) y objetos del dominio, en ambos sentidos.

Es la única frontera donde conviven los dos mundos: ni el dominio conoce Pydantic
ni los endpoints conocen NumPy.
"""

import uuid

import numpy as np

from app.application.compute_surface_uc import ComputeSurfaceCommand
from app.application.run_simulation_uc import RunSimulationCommand
from app.domain.entities import (
    Dataset,
    DatasetConfig,
    ExperimentConfig,
    GeneratedDataset,
    LossSurfaceGrid,
    NeuronParams,
    SurfaceBounds,
    TrajectoryResult,
)
from app.infrastructure.schemas.common_schemas import PointSchema
from app.infrastructure.schemas.dataset_schemas import (
    AnalyticalOptimumSchema,
    DatasetGenerateRequest,
    DatasetGenerateResponse,
    DatasetMetadataSchema,
)
from app.infrastructure.schemas.simulation_schemas import (
    EpochSnapshotSchema,
    ExperimentSchema,
    LossSurfaceRequest,
    LossSurfaceResponse,
    TrainSimulationRequest,
    TrainSimulationResponse,
    TrajectoryResultSchema,
)

RESOURCE_ID_LENGTH = 12


def _new_resource_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:RESOURCE_ID_LENGTH]}"


def _to_dataset(points: list[PointSchema]) -> Dataset:
    return Dataset(
        x=np.array([point.x for point in points], dtype=float),
        y=np.array([point.y for point in points], dtype=float),
    )


# ---------- datasets ----------


def to_dataset_config(request: DatasetGenerateRequest) -> DatasetConfig:
    return DatasetConfig(
        n_samples=request.n_samples,
        true_w=request.true_w,
        true_b=request.true_b,
        noise_std=request.noise_std,
        x_min=request.x_min,
        x_max=request.x_max,
        seed=request.seed,
    )


def to_dataset_response(generated: GeneratedDataset) -> DatasetGenerateResponse:
    dataset, optimum = generated.dataset, generated.optimum
    return DatasetGenerateResponse(
        dataset_id=_new_resource_id("ds_synth"),
        points=[
            PointSchema(x=x, y=y)
            for x, y in zip(dataset.x.tolist(), dataset.y.tolist())
        ],
        analytical_optimum=AnalyticalOptimumSchema(
            w_opt=optimum.w_opt, b_opt=optimum.b_opt, min_loss=optimum.min_loss
        ),
        metadata=DatasetMetadataSchema(
            n_samples=dataset.size,
            seed=generated.config.seed,
            x_mean=dataset.x_mean,
            y_mean=dataset.y_mean,
        ),
    )


# ---------- simulations/train ----------


def _to_experiment_config(experiment: ExperimentSchema) -> ExperimentConfig:
    return ExperimentConfig(
        id=experiment.id,
        label=experiment.label,
        learning_rate=experiment.learning_rate,
        strategy=experiment.strategy,
        angle_deviation_deg=experiment.angle_deviation_deg,
    )


def to_simulation_command(request: TrainSimulationRequest) -> RunSimulationCommand:
    return RunSimulationCommand(
        dataset=_to_dataset(request.points),
        start=NeuronParams(w=request.initial_w, b=request.initial_b),
        epochs=request.epochs,
        experiments=tuple(_to_experiment_config(e) for e in request.experiments),
    )


def _to_trajectory_schema(result: TrajectoryResult) -> TrajectoryResultSchema:
    final = result.final
    return TrajectoryResultSchema(
        experiment_id=result.experiment_id,
        label=result.label,
        status=result.status,
        final_w=final.w,
        final_b=final.b,
        final_loss=final.loss,
        convergence_epoch=result.convergence_epoch,
        divergence_epoch=result.divergence_epoch,
        distance_to_optimum=result.distance_to_optimum,
        history=[EpochSnapshotSchema.model_validate(s) for s in result.history],
    )


def to_train_response(results: tuple[TrajectoryResult, ...]) -> TrainSimulationResponse:
    return TrainSimulationResponse(
        simulation_id=_new_resource_id("sim"),
        results=[_to_trajectory_schema(result) for result in results],
    )


# ---------- simulations/loss-surface ----------


def to_surface_command(request: LossSurfaceRequest) -> ComputeSurfaceCommand:
    return ComputeSurfaceCommand(
        dataset=_to_dataset(request.points),
        bounds=SurfaceBounds(
            w_min=request.w_min,
            w_max=request.w_max,
            b_min=request.b_min,
            b_max=request.b_max,
        ),
        grid_size=request.grid_size,
    )


def to_surface_response(grid: LossSurfaceGrid) -> LossSurfaceResponse:
    return LossSurfaceResponse(
        w_axis=grid.w_axis.tolist(),
        b_axis=grid.b_axis.tolist(),
        loss_matrix=grid.loss_matrix.tolist(),
        min_loss_in_grid=grid.min_loss,
        max_loss_in_grid=grid.max_loss,
    )
