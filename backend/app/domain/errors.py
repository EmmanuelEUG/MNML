"""Excepciones puras del dominio matemático (sin dependencia de HTTP ni FastAPI)."""


class DomainError(Exception):
    """Base de errores lógicos o numéricos del dominio."""

    code: str = "DOMAIN_ERROR"

    def __init__(self, message: str, *, code: str | None = None) -> None:
        super().__init__(message)
        if code is not None:
            self.code = code


class InvalidParameterError(DomainError):
    """Parámetro o dataset matemáticamente inválido (ej. varianza nula en x)."""

    code: str = "INVALID_PARAMETER"


class NumericalInstabilityError(DomainError):
    """Overflow o valores no finitos que impiden producir siquiera una época válida."""

    code: str = "NUMERICAL_INSTABILITY"
