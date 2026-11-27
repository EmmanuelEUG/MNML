from fastapi import APIRouter

from app.infrastructure.presets.presets_catalog import PRESETS_CATALOG
from app.infrastructure.schemas.preset_schemas import PresetSchema

router = APIRouter(tags=["Presets"])


@router.get("/presets", summary="Catálogo de escenarios SaaS preconfigurados")
def list_presets() -> list[PresetSchema]:
    return list(PRESETS_CATALOG)
