"""Cálculo vectorizado de la superficie de pérdida L(w, b) sobre una malla 2D."""

import numpy as np

from app.domain.entities import Dataset, LossSurfaceGrid, SurfaceBounds
from app.domain.errors import InvalidParameterError
from app.domain.numerics import ensure_finite


def compute_loss_surface(
    dataset: Dataset, bounds: SurfaceBounds, grid_size: int = 40
) -> LossSurfaceGrid:
    """Evalúa L(w, b) sobre una malla grid_size x grid_size compatible con Plotly.

    Convención de orientación:
      loss_matrix[j][i] = L(w_axis[i], b_axis[j])
    """
    if grid_size < 2:
        raise InvalidParameterError("grid_size debe ser al menos 2.")
    if bounds.w_max <= bounds.w_min:
        raise InvalidParameterError("w_max debe ser estrictamente mayor que w_min.")
    if bounds.b_max <= bounds.b_min:
        raise InvalidParameterError("b_max debe ser estrictamente mayor que b_min.")

    ensure_finite(bounds.w_min, "w_min")
    ensure_finite(bounds.w_max, "w_max")
    ensure_finite(bounds.b_min, "b_min")
    ensure_finite(bounds.b_max, "b_max")

    w_axis = np.linspace(bounds.w_min, bounds.w_max, grid_size, dtype=float)
    b_axis = np.linspace(bounds.b_min, bounds.b_max, grid_size, dtype=float)

    w_grid, b_grid = np.meshgrid(w_axis, b_axis)  # shape: (grid_size, grid_size)

    with np.errstate(over="ignore", invalid="ignore"):
        predictions = w_grid[..., np.newaxis] * dataset.x + b_grid[..., np.newaxis]
        residuals = predictions - dataset.y
        loss_matrix = np.mean(residuals * residuals, axis=-1)

    ensure_finite(loss_matrix, "loss_matrix")

    min_loss = float(np.min(loss_matrix))
    max_loss = float(np.max(loss_matrix))
    ensure_finite(min_loss, "min_loss")
    ensure_finite(max_loss, "max_loss")

    return LossSurfaceGrid(
        w_axis=w_axis,
        b_axis=b_axis,
        loss_matrix=loss_matrix,
        min_loss=min_loss,
        max_loss=max_loss,
    )
