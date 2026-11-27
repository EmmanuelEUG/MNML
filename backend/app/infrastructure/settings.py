"""Configuración de la aplicación (variables de entorno con valores por defecto)."""

import os

SERVICE_NAME = "MNML-API"
API_VERSION = "1.0.0"
API_V1_PREFIX = "/api/v1"

CORS_ORIGINS_ENV_VAR = "MNML_CORS_ORIGINS"
DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"


def load_cors_origins() -> list[str]:
    """Orígenes permitidos, separados por coma (ej. el dominio de Vercel en producción)."""
    raw_origins = os.getenv(CORS_ORIGINS_ENV_VAR, DEFAULT_CORS_ORIGINS)
    return [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
