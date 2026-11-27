"""DTOs de GET /presets.

Los campos numéricos no repiten los rangos de los endpoints a propósito: el catálogo
publica los valores tal cual los define el contrato (ver README, punto 'Presets').
"""

from app.domain.entities import Strategy
from app.infrastructure.schemas.common_schemas import ApiModel


class PresetDatasetParams(ApiModel):
    n_samples: int
    true_w: float
    true_b: float
    noise_std: float
    x_min: float
    x_max: float
    seed: int | None


class PresetInitialParams(ApiModel):
    initial_w: float
    initial_b: float
    epochs: int


class PresetExperiment(ApiModel):
    id: str
    label: str
    learning_rate: float
    strategy: Strategy
    angle_deviation_deg: float


class PresetSchema(ApiModel):
    id: str
    name: str
    description: str
    x_label: str
    y_label: str
    x_unit: str
    y_unit: str
    default_dataset_params: PresetDatasetParams
    default_initial_params: PresetInitialParams
    recommended_experiments: list[PresetExperiment]
