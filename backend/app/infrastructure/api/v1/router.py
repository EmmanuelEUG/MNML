"""Agregador de rutas de la versión 1 de la API."""

from fastapi import APIRouter

from app.infrastructure.api.v1.endpoints import datasets, health, presets, simulations

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(presets.router)
api_v1_router.include_router(datasets.router)
api_v1_router.include_router(simulations.router)
