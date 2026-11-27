"""Tipos y modelos compartidos por todos los esquemas del contrato API."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

MIN_POINTS = 10
MAX_POINTS = 500

# JSON estándar no admite NaN/Infinity: ningún número puede salir (ni entrar) así.
FiniteFloat = Annotated[float, Field(allow_inf_nan=False)]


class ApiModel(BaseModel):
    """Base estricta: rechaza campos desconocidos para detectar errores de contrato."""

    model_config = ConfigDict(extra="forbid")


class PointSchema(ApiModel):
    x: FiniteFloat
    y: FiniteFloat


class HealthResponse(ApiModel):
    status: str
    service: str
    version: str


class ErrorResponse(ApiModel):
    error: str
    message: str
    details: str | None = None
