"""Punto de entrada de FastAPI: ensambla CORS, manejo de errores y rutas."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.infrastructure.api.v1.router import api_v1_router
from app.infrastructure.error_handlers import register_error_handlers
from app.infrastructure.settings import (
    API_V1_PREFIX,
    API_VERSION,
    load_cors_origin_regex,
    load_cors_origins,
)


def create_app() -> FastAPI:
    app = FastAPI(
        title="MNML API",
        version=API_VERSION,
        description="Laboratorio interactivo de optimización: descenso del gradiente sobre una neurona lineal.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=load_cors_origins(),
        allow_origin_regex=load_cors_origin_regex(),
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    app.include_router(api_v1_router, prefix=API_V1_PREFIX)
    return app


app = create_app()
