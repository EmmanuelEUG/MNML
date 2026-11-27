"""Caso de uso: calcular la superficie de pérdida L(w, b)."""

from dataclasses import dataclass

from app.domain.entities import Dataset, LossSurfaceGrid, SurfaceBounds
from app.domain.loss_surface import compute_loss_surface


@dataclass(frozen=True)
class ComputeSurfaceCommand:
    dataset: Dataset
    bounds: SurfaceBounds
    grid_size: int


class ComputeLossSurfaceUseCase:
    def execute(self, command: ComputeSurfaceCommand) -> LossSurfaceGrid:
        return compute_loss_surface(command.dataset, command.bounds, command.grid_size)
