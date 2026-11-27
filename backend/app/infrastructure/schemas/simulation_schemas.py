"""DTOs de POST /simulations/train y POST /simulations/loss-surface."""

from pydantic import ConfigDict, Field, model_validator

from app.domain.entities import Strategy, TrainingStatus
from app.domain.gradient_descent import MAX_ANGLE_DEVIATION_DEG
from app.infrastructure.schemas.common_schemas import (
    MAX_POINTS,
    MIN_POINTS,
    ApiModel,
    FiniteFloat,
    PointSchema,
)

MAX_EXPERIMENTS = 3


# ---------- /simulations/train ----------


class ExperimentSchema(ApiModel):
    id: str = Field(min_length=1)
    label: str = Field(min_length=1)
    learning_rate: float = Field(ge=0.0001, le=5.0)
    strategy: Strategy
    angle_deviation_deg: float = Field(
        0.0, ge=-MAX_ANGLE_DEVIATION_DEG, le=MAX_ANGLE_DEVIATION_DEG
    )

    @model_validator(mode="after")
    def require_angle_for_suboptimal(self) -> "ExperimentSchema":
        if self.strategy is Strategy.SUBOPTIMAL_ANGLE and self.angle_deviation_deg == 0.0:
            raise ValueError(
                "angle_deviation_deg debe ser distinto de 0 con strategy='suboptimal_angle'"
            )
        return self


class TrainSimulationRequest(ApiModel):
    points: list[PointSchema] = Field(min_length=MIN_POINTS, max_length=MAX_POINTS)
    initial_w: float = Field(ge=-100.0, le=100.0)
    initial_b: float = Field(ge=-200.0, le=200.0)
    epochs: int = Field(ge=10, le=1000)
    experiments: list[ExperimentSchema] = Field(min_length=1, max_length=MAX_EXPERIMENTS)

    @model_validator(mode="after")
    def check_unique_experiment_ids(self) -> "TrainSimulationRequest":
        ids = [experiment.id for experiment in self.experiments]
        if len(ids) != len(set(ids)):
            raise ValueError("Los id de los experimentos deben ser únicos")
        return self


class EpochSnapshotSchema(ApiModel):
    model_config = ConfigDict(from_attributes=True)

    epoch: int
    w: FiniteFloat
    b: FiniteFloat
    loss: FiniteFloat
    grad_w: FiniteFloat
    grad_b: FiniteFloat
    grad_norm: FiniteFloat


class TrajectoryResultSchema(ApiModel):
    experiment_id: str
    label: str
    status: TrainingStatus
    final_w: FiniteFloat
    final_b: FiniteFloat
    final_loss: FiniteFloat
    convergence_epoch: int | None
    divergence_epoch: int | None
    distance_to_optimum: FiniteFloat
    history: list[EpochSnapshotSchema]


class TrainSimulationResponse(ApiModel):
    simulation_id: str
    results: list[TrajectoryResultSchema]


# ---------- /simulations/loss-surface ----------


class LossSurfaceRequest(ApiModel):
    points: list[PointSchema] = Field(min_length=MIN_POINTS, max_length=MAX_POINTS)
    w_min: FiniteFloat = -20.0
    w_max: FiniteFloat = 20.0
    b_min: FiniteFloat = -50.0
    b_max: FiniteFloat = 100.0
    grid_size: int = Field(40, ge=15, le=60)

    @model_validator(mode="after")
    def check_bounds(self) -> "LossSurfaceRequest":
        if self.w_max <= self.w_min:
            raise ValueError("w_max debe ser mayor que w_min")
        if self.b_max <= self.b_min:
            raise ValueError("b_max debe ser mayor que b_min")
        return self


class LossSurfaceResponse(ApiModel):
    w_axis: list[FiniteFloat]
    b_axis: list[FiniteFloat]
    loss_matrix: list[list[FiniteFloat]]
    min_loss_in_grid: FiniteFloat
    max_loss_in_grid: FiniteFloat
