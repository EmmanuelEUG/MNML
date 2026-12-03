"""Generador de datasets sintéticos con ruido gaussiano y solución analítica OLS."""

import numpy as np

from app.domain.entities import (
    AnalyticalOptimum,
    Dataset,
    DatasetConfig,
    GeneratedDataset,
)
from app.domain.errors import InvalidParameterError
from app.domain.loss_function import compute_mse_loss
from app.domain.numerics import ensure_finite

MIN_X_VARIANCE_SUM = 1e-12


def compute_ols_optimum(dataset: Dataset) -> AnalyticalOptimum:
    """Calcula la solución analítica cerrada por Mínimos Cuadrados Ordinarios (OLS)."""
    x_mean = dataset.x_mean
    y_mean = dataset.y_mean
    dx = dataset.x - x_mean
    dy = dataset.y - y_mean

    denominator = float(np.dot(dx, dx))
    if denominator <= MIN_X_VARIANCE_SUM:
        raise InvalidParameterError(
            "La varianza de x es nula; no existe una solución OLS única."
        )

    numerator = float(np.dot(dx, dy))
    w_opt = numerator / denominator
    b_opt = y_mean - w_opt * x_mean
    min_loss = compute_mse_loss(dataset, w_opt, b_opt)

    ensure_finite(w_opt, "w_opt")
    ensure_finite(b_opt, "b_opt")
    ensure_finite(min_loss, "min_loss")

    return AnalyticalOptimum(w_opt=w_opt, b_opt=b_opt, min_loss=min_loss)


def generate_dataset(config: DatasetConfig) -> GeneratedDataset:
    """Genera N puntos y = true_w * x + true_b + ε, ε ~ N(0, noise_std^2), más óptimo OLS."""
    if config.n_samples < 2:
        raise InvalidParameterError("n_samples debe ser al menos 2.")
    if config.noise_std < 0.0:
        raise InvalidParameterError("noise_std no puede ser negativo.")
    if config.x_max <= config.x_min:
        raise InvalidParameterError("x_max debe ser estrictamente mayor que x_min.")

    ensure_finite(config.true_w, "true_w")
    ensure_finite(config.true_b, "true_b")
    ensure_finite(config.noise_std, "noise_std")
    ensure_finite(config.x_min, "x_min")
    ensure_finite(config.x_max, "x_max")

    rng = np.random.default_rng(config.seed)
    x = rng.uniform(config.x_min, config.x_max, size=config.n_samples).astype(float)
    noise = (
        rng.normal(0.0, config.noise_std, size=config.n_samples).astype(float)
        if config.noise_std > 0.0
        else np.zeros(config.n_samples, dtype=float)
    )
    y = config.true_w * x + config.true_b + noise

    dataset = Dataset(x=x, y=y)
    optimum = compute_ols_optimum(dataset)
    return GeneratedDataset(config=config, dataset=dataset, optimum=optimum)
