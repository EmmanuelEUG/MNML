"""DTOs de POST /datasets/generate."""

from pydantic import Field, model_validator

from app.infrastructure.schemas.common_schemas import (
    MAX_POINTS,
    MIN_POINTS,
    ApiModel,
    FiniteFloat,
    PointSchema,
)


class DatasetGenerateRequest(ApiModel):
    n_samples: int = Field(80, ge=MIN_POINTS, le=MAX_POINTS)
    true_w: float = Field(2.5, ge=-50.0, le=50.0)
    true_b: float = Field(15.0, ge=-100.0, le=100.0)
    noise_std: float = Field(2.0, ge=0.0, le=20.0)
    x_min: FiniteFloat = 0.0
    x_max: FiniteFloat = 10.0
    seed: int | None = None

    @model_validator(mode="after")
    def check_x_range(self) -> "DatasetGenerateRequest":
        if self.x_max <= self.x_min:
            raise ValueError("x_max debe ser mayor que x_min")
        return self


class AnalyticalOptimumSchema(ApiModel):
    w_opt: FiniteFloat
    b_opt: FiniteFloat
    min_loss: FiniteFloat


class DatasetMetadataSchema(ApiModel):
    n_samples: int
    seed: int | None
    x_mean: FiniteFloat
    y_mean: FiniteFloat


class DatasetGenerateResponse(ApiModel):
    dataset_id: str
    points: list[PointSchema]
    analytical_optimum: AnalyticalOptimumSchema
    metadata: DatasetMetadataSchema
