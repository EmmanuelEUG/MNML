from fastapi import APIRouter

from app.infrastructure.api.dependencies import GenerateDatasetUC
from app.infrastructure.api.v1.error_responses import COMPUTE_ERROR_RESPONSES
from app.infrastructure.mappers import to_dataset_config, to_dataset_response
from app.infrastructure.schemas.dataset_schemas import (
    DatasetGenerateRequest,
    DatasetGenerateResponse,
)

router = APIRouter(prefix="/datasets", tags=["Datasets"])


@router.post(
    "/generate",
    summary="Genera un dataset sintético con ruido gaussiano y su óptimo OLS",
    responses=COMPUTE_ERROR_RESPONSES,
)
def generate_dataset(
    request: DatasetGenerateRequest, use_case: GenerateDatasetUC
) -> DatasetGenerateResponse:
    generated = use_case.execute(to_dataset_config(request))
    return to_dataset_response(generated)
