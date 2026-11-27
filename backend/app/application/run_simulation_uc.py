"""Caso de uso: simulación comparativa de hasta 3 trayectorias de descenso."""

from dataclasses import dataclass

from app.domain.dataset_generator import compute_ols_optimum
from app.domain.entities import (
    Dataset,
    ExperimentConfig,
    NeuronParams,
    SimulationSetup,
    TrajectoryResult,
)
from app.domain.gradient_descent import run_gradient_descent


@dataclass(frozen=True)
class RunSimulationCommand:
    dataset: Dataset
    start: NeuronParams
    epochs: int
    experiments: tuple[ExperimentConfig, ...]


class RunComparisonSimulationUseCase:
    """Entrena todas las configuraciones con el mismo dataset y punto inicial (RN-02)."""

    def execute(self, command: RunSimulationCommand) -> tuple[TrajectoryResult, ...]:
        setup = SimulationSetup(
            dataset=command.dataset,
            start=command.start,
            max_epochs=command.epochs,
            optimum=compute_ols_optimum(command.dataset),
        )
        return tuple(
            run_gradient_descent(setup, experiment)
            for experiment in command.experiments
        )
