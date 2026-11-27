from fastapi import APIRouter

from app.infrastructure.schemas.common_schemas import HealthResponse
from app.infrastructure.settings import API_VERSION, SERVICE_NAME

router = APIRouter(tags=["Health"])


@router.get("/health", summary="Verifica que el servicio esté operativo")
def get_health() -> HealthResponse:
    return HealthResponse(status="ok", service=SERVICE_NAME, version=API_VERSION)
