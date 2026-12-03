"""Función de predicción lineal, pérdida MSE y gradiente analítico (100 % NumPy)."""

import math
import numpy as np

from app.domain.entities import Dataset


def predict(x: np.ndarray, w: float, b: float) -> np.ndarray:
    """Modelo de neurona artificial lineal: y_hat = w * x + b."""
    return w * x + b


def compute_mse_loss(dataset: Dataset, w: float, b: float) -> float:
    """Error cuadrático medio L(w, b) = (1/N) * sum((w*x_i + b - y_i)^2)."""
    with np.errstate(over="ignore", invalid="ignore"):
        residuals = predict(dataset.x, w, b) - dataset.y
        return float(np.mean(residuals * residuals))


def compute_analytical_gradient(dataset: Dataset, w: float, b: float) -> tuple[float, float]:
    """Gradiente analítico exacto: (∂L/∂w, ∂L/∂b)."""
    with np.errstate(over="ignore", invalid="ignore"):
        residuals = predict(dataset.x, w, b) - dataset.y
        factor = 2.0 / dataset.size
        grad_w = float(factor * np.dot(residuals, dataset.x))
        grad_b = float(factor * np.sum(residuals))
        return grad_w, grad_b


def compute_loss_and_gradient(
    dataset: Dataset, w: float, b: float
) -> tuple[float, float, float, float]:
    """Calcula en una sola pasada (loss, grad_w, grad_b, grad_norm)."""
    with np.errstate(over="ignore", invalid="ignore"):
        residuals = predict(dataset.x, w, b) - dataset.y
        n = dataset.size
        loss = float(np.dot(residuals, residuals) / n)
        factor = 2.0 / n
        grad_w = float(factor * np.dot(residuals, dataset.x))
        grad_b = float(factor * np.sum(residuals))
        grad_norm = math.hypot(grad_w, grad_b) if (
            math.isfinite(grad_w) and math.isfinite(grad_b)
        ) else float("inf")
        return loss, grad_w, grad_b, grad_norm
