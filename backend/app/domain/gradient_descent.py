"""Motor de Descenso del Gradiente desde cero con 3 estrategias y guardas RN-04/05/06."""

import math

from app.domain.entities import (
    EpochSnapshot,
    ExperimentConfig,
    SimulationSetup,
    Strategy,
    TrajectoryResult,
    TrainingStatus,
)
from app.domain.errors import InvalidParameterError, NumericalInstabilityError
from app.domain.loss_function import compute_loss_and_gradient
from app.domain.numerics import is_all_finite

MAX_ANGLE_DEVIATION_DEG = 85.0
DIVERGENCE_LOSS_THRESHOLD = 1e9
GRAD_NORM_TOLERANCE = 1e-4
LOSS_DELTA_TOLERANCE = 1e-6
LOSS_STAGNATION_PATIENCE = 5


def compute_step_direction(
    strategy: Strategy,
    epoch: int,
    grad_w: float,
    grad_b: float,
    angle_deviation_deg: float,
) -> tuple[float, float]:
    """Calcula la dirección de paso d = (d_w, d_b) según la estrategia elegida."""
    neg_gw = -grad_w
    neg_gb = -grad_b

    if strategy is Strategy.OPTIMAL_GRADIENT:
        return neg_gw, neg_gb

    if strategy is Strategy.SUBOPTIMAL_ANGLE:
        theta = math.radians(angle_deviation_deg)
        cos_t = math.cos(theta)
        sin_t = math.sin(theta)
        d_w = neg_gw * cos_t - neg_gb * sin_t
        d_b = neg_gw * sin_t + neg_gb * cos_t
        return d_w, d_b

    if strategy is Strategy.COORDINATE_DESCENT:
        if epoch % 2 == 0:
            return neg_gw, 0.0
        return 0.0, neg_gb

    raise InvalidParameterError(f"Estrategia desconocida: {strategy}")


def _validate_experiment(setup: SimulationSetup, experiment: ExperimentConfig) -> None:
    if setup.max_epochs < 1:
        raise InvalidParameterError("max_epochs debe ser al menos 1.")
    if not math.isfinite(experiment.learning_rate) or experiment.learning_rate <= 0.0:
        raise InvalidParameterError("learning_rate debe ser un número finito positivo.")
    if not is_all_finite(setup.start.w, setup.start.b):
        raise NumericalInstabilityError(
            "Los parámetros iniciales (w0, b0) deben ser números finitos."
        )
    if experiment.strategy is Strategy.SUBOPTIMAL_ANGLE:
        angle = experiment.angle_deviation_deg
        if not math.isfinite(angle) or angle == 0.0 or abs(angle) > MAX_ANGLE_DEVIATION_DEG:
            raise InvalidParameterError(
                f"Para 'suboptimal_angle', angle_deviation_deg debe estar en "
                f"[-{MAX_ANGLE_DEVIATION_DEG}, {MAX_ANGLE_DEVIATION_DEG}] y ser distinto de 0."
            )


def run_gradient_descent(
    setup: SimulationSetup, experiment: ExperimentConfig
) -> TrajectoryResult:
    """Ejecuta el descenso del gradiente respetando RN-02, RN-04, RN-05 y RN-06."""
    _validate_experiment(setup, experiment)

    w = float(setup.start.w)
    b = float(setup.start.b)
    lr = float(experiment.learning_rate)
    strategy = experiment.strategy
    angle_deg = float(experiment.angle_deviation_deg)

    history: list[EpochSnapshot] = []
    status = TrainingStatus.MAX_EPOCHS_REACHED
    convergence_epoch: int | None = None
    divergence_epoch: int | None = None
    prev_loss: float | None = None
    stagnation_streak = 0

    for epoch in range(setup.max_epochs + 1):
        loss, grad_w, grad_b, grad_norm = compute_loss_and_gradient(setup.dataset, w, b)

        if not is_all_finite(w, b, loss, grad_w, grad_b, grad_norm):
            if not history:
                raise NumericalInstabilityError(
                    "Los valores iniciales producen pérdida o gradiente no finito."
                )
            status = TrainingStatus.DIVERGED
            divergence_epoch = history[-1].epoch
            break

        snapshot = EpochSnapshot(
            epoch=epoch,
            w=w,
            b=b,
            loss=loss,
            grad_w=grad_w,
            grad_b=grad_b,
            grad_norm=grad_norm,
        )
        history.append(snapshot)

        # RN-04: corte limpio por divergencia (loss > 1e9)
        if loss > DIVERGENCE_LOSS_THRESHOLD:
            status = TrainingStatus.DIVERGED
            divergence_epoch = epoch
            break

        # RN-05: criterios de convergencia
        if grad_norm < GRAD_NORM_TOLERANCE:
            status = TrainingStatus.CONVERGED
            convergence_epoch = epoch
            break

        if prev_loss is not None and abs(loss - prev_loss) < LOSS_DELTA_TOLERANCE:
            stagnation_streak += 1
            if stagnation_streak >= LOSS_STAGNATION_PATIENCE:
                status = TrainingStatus.CONVERGED
                convergence_epoch = epoch
                break
        else:
            stagnation_streak = 0

        prev_loss = loss

        if epoch == setup.max_epochs:
            break

        d_w, d_b = compute_step_direction(strategy, epoch, grad_w, grad_b, angle_deg)
        next_w = w + lr * d_w
        next_b = b + lr * d_b

        if not is_all_finite(next_w, next_b):
            status = TrainingStatus.DIVERGED
            divergence_epoch = epoch
            break

        w, b = next_w, next_b

    final = history[-1]
    distance = math.hypot(final.w - setup.optimum.w_opt, final.b - setup.optimum.b_opt)
    if not math.isfinite(distance):
        raise NumericalInstabilityError("La distancia al óptimo no es finita.")

    return TrajectoryResult(
        experiment_id=experiment.id,
        label=experiment.label,
        status=status,
        history=tuple(history),
        convergence_epoch=convergence_epoch,
        divergence_epoch=divergence_epoch,
        distance_to_optimum=distance,
    )
