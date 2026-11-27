from fastapi import APIRouter

from app.infrastructure.api.dependencies import ComputeSurfaceUC, RunSimulationUC
from app.infrastructure.api.v1.error_responses import COMPUTE_ERROR_RESPONSES
from app.infrastructure.mappers import (
    to_simulation_command,
    to_surface_command,
    to_surface_response,
    to_train_response,
)
from app.infrastructure.schemas.simulation_schemas import (
    LossSurfaceRequest,
    LossSurfaceResponse,
    TrainSimulationRequest,
    TrainSimulationResponse,
)

router = APIRouter(prefix="/simulations", tags=["Simulations"])


@router.post(
    "/train",
    summary="Entrena hasta 3 trayectorias de descenso del gradiente",
    responses=COMPUTE_ERROR_RESPONSES,
)
def train_simulation(
    request: TrainSimulationRequest, use_case: RunSimulationUC
) -> TrainSimulationResponse:
    results = use_case.execute(to_simulation_command(request))
    return to_train_response(results)


@router.post(
    "/loss-surface",
    summary="Calcula la malla de la superficie de pérdida L(w, b)",
    responses=COMPUTE_ERROR_RESPONSES,
)
def compute_loss_surface(
    request: LossSurfaceRequest, use_case: ComputeSurfaceUC
) -> LossSurfaceResponse:
    grid = use_case.execute(to_surface_command(request))
    return to_surface_response(grid)
