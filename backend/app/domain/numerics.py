"""Guardas numéricas puras para impedir la propagación de NaN o Infinity."""

import math
import numpy as np

from app.domain.errors import NumericalInstabilityError


def is_all_finite(*values: float) -> bool:
    """Devuelve True solo si todos los escalares son números finitos."""
    return all(math.isfinite(v) for v in values)


def ensure_finite(value: float | np.ndarray, name: str = "valor") -> None:
    """Lanza NumericalInstabilityError si el escalar o arreglo contiene NaN/Inf."""
    if isinstance(value, np.ndarray):
        if not np.all(np.isfinite(value)):
            raise NumericalInstabilityError(
                f"Inestabilidad numérica: '{name}' contiene valores no finitos (NaN/Inf)."
            )
        return

    if not math.isfinite(float(value)):
        raise NumericalInstabilityError(
            f"Inestabilidad numérica: '{name}' no es un número finito."
        )
