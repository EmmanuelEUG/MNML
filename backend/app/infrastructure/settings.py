"""Configuración de la aplicación (variables de entorno con valores por defecto)."""

import os

SERVICE_NAME = "MNML-API"
API_VERSION = "1.0.0"
API_V1_PREFIX = "/api/v1"

CORS_ORIGINS_ENV_VAR = "MNML_CORS_ORIGINS"
CORS_ORIGIN_REGEX_ENV_VAR = "MNML_CORS_ORIGIN_REGEX"
DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"


def load_cors_origins() -> list[str]:
    """Orígenes permitidos, separados por coma (ej. el dominio de Vercel en producción)."""
    raw_origins = os.getenv(CORS_ORIGINS_ENV_VAR, DEFAULT_CORS_ORIGINS)
    return [origin.strip() for origin in raw_origins.split(",") if origin.strip()]


def load_cors_origin_regex() -> str | None:
    """Patrón regex opcional para orígenes permitidos (ej. previews de Vercel)."""
    raw_regex = os.getenv(CORS_ORIGIN_REGEX_ENV_VAR, "").strip()
    return raw_regex or None
