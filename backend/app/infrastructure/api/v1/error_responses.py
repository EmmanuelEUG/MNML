"""Respuestas de error documentadas en Swagger para los endpoints de cálculo."""

from app.infrastructure.schemas.common_schemas import ErrorResponse

COMPUTE_ERROR_RESPONSES: dict[int | str, dict] = {
    400: {"model": ErrorResponse, "description": "Error lógico de dominio o inestabilidad numérica."},
    500: {"model": ErrorResponse, "description": "Error interno no controlado."},
}
