"""Proveedores de dependencias de FastAPI (permiten sustituir casos de uso en pruebas)."""

from typing import Annotated

from fastapi import Depends

from app.application.compute_surface_uc import ComputeLossSurfaceUseCase
from app.application.generate_dataset_uc import GenerateDatasetUseCase
from app.application.run_simulation_uc import RunComparisonSimulationUseCase


def get_generate_dataset_use_case() -> GenerateDatasetUseCase:
    return GenerateDatasetUseCase()


def get_run_simulation_use_case() -> RunComparisonSimulationUseCase:
    return RunComparisonSimulationUseCase()


def get_compute_surface_use_case() -> ComputeLossSurfaceUseCase:
    return ComputeLossSurfaceUseCase()


GenerateDatasetUC = Annotated[GenerateDatasetUseCase, Depends(get_generate_dataset_use_case)]
RunSimulationUC = Annotated[
    RunComparisonSimulationUseCase, Depends(get_run_simulation_use_case)
]
ComputeSurfaceUC = Annotated[ComputeLossSurfaceUseCase, Depends(get_compute_surface_use_case)]
