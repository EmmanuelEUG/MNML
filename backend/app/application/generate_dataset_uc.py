"""Caso de uso: generar un dataset sintético junto con su óptimo analítico."""

from app.domain.dataset_generator import generate_dataset
from app.domain.entities import DatasetConfig, GeneratedDataset


class GenerateDatasetUseCase:
    def execute(self, config: DatasetConfig) -> GeneratedDataset:
        return generate_dataset(config)
