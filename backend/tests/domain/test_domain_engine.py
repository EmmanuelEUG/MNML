"""Pruebas unitarias exhaustivas del núcleo matemático puro (backend/app/domain)."""

import math
import numpy as np
import pytest

from app.domain.dataset_generator import compute_ols_optimum, generate_dataset
from app.domain.entities import (
    Dataset,
    DatasetConfig,
    ExperimentConfig,
    NeuronParams,
    SimulationSetup,
    Strategy,
    SurfaceBounds,
    TrainingStatus,
)
from app.domain.errors import DomainError, InvalidParameterError, NumericalInstabilityError
from app.domain.gradient_descent import compute_step_direction, run_gradient_descent
from app.domain.loss_function import (
    compute_analytical_gradient,
    compute_loss_and_gradient,
    compute_mse_loss,
)
from app.domain.loss_surface import compute_loss_surface
from app.domain.numerics import ensure_finite


def test_ols_recovers_exact_parameters_with_zero_noise():
    generated = generate_dataset(
        DatasetConfig(n_samples=50, true_w=3.25, true_b=-7.5, noise_std=0.0, seed=7)
    )
    assert math.isclose(generated.optimum.w_opt, 3.25, rel_tol=1e-9, abs_tol=1e-9)
    assert math.isclose(generated.optimum.b_opt, -7.5, rel_tol=1e-9, abs_tol=1e-9)
    assert math.isclose(generated.optimum.min_loss, 0.0, abs_tol=1e-12)


def test_analytical_gradient_matches_numerical_finite_differences():
    generated = generate_dataset(
        DatasetConfig(n_samples=60, true_w=2.5, true_b=15.0, noise_std=2.0, seed=42)
    )
    ds = generated.dataset
    w, b = -1.2, 8.4
    eps = 1e-6

    grad_w, grad_b = compute_analytical_gradient(ds, w, b)
    num_gw = (compute_mse_loss(ds, w + eps, b) - compute_mse_loss(ds, w - eps, b)) / (2 * eps)
    num_gb = (compute_mse_loss(ds, w, b + eps) - compute_mse_loss(ds, w, b - eps)) / (2 * eps)

    assert math.isclose(grad_w, num_gw, rel_tol=1e-5, abs_tol=1e-5)
    assert math.isclose(grad_b, num_gb, rel_tol=1e-5, abs_tol=1e-5)

    loss, lg_w, lg_b, grad_norm = compute_loss_and_gradient(ds, w, b)
    assert math.isclose(loss, compute_mse_loss(ds, w, b), rel_tol=1e-12)
    assert math.isclose(lg_w, grad_w, rel_tol=1e-12)
    assert math.isclose(lg_b, grad_b, rel_tol=1e-12)
    assert math.isclose(grad_norm, math.hypot(grad_w, grad_b), rel_tol=1e-12)


def test_optimal_gradient_converges_to_ols_optimum():
    generated = generate_dataset(
        DatasetConfig(n_samples=80, true_w=2.5, true_b=15.0, noise_std=2.0, x_min=-5.0, x_max=5.0, seed=42)
    )
    setup = SimulationSetup(
        dataset=generated.dataset,
        start=NeuronParams(w=-2.0, b=0.0),
        max_epochs=300,
        optimum=generated.optimum,
    )
    result = run_gradient_descent(
        setup,
        ExperimentConfig(
            id="opt",
            label="Óptimo",
            learning_rate=0.05,
            strategy=Strategy.OPTIMAL_GRADIENT,
        ),
    )

    assert result.status is TrainingStatus.CONVERGED
    assert result.convergence_epoch is not None
    assert result.divergence_epoch is None
    assert result.distance_to_optimum < 0.005
    assert result.final.loss < generated.optimum.min_loss + 1e-4


def test_excessive_learning_rate_diverges_cleanly_without_non_finite_values():
    generated = generate_dataset(
        DatasetConfig(n_samples=80, true_w=2.5, true_b=15.0, noise_std=2.0, seed=42)
    )
    setup = SimulationSetup(
        dataset=generated.dataset,
        start=NeuronParams(w=-2.0, b=0.0),
        max_epochs=150,
        optimum=generated.optimum,
    )
    result = run_gradient_descent(
        setup,
        ExperimentConfig(
            id="div",
            label="Divergente",
            learning_rate=0.055,
            strategy=Strategy.OPTIMAL_GRADIENT,
        ),
    )

    assert result.status is TrainingStatus.DIVERGED
    assert result.divergence_epoch == result.history[-1].epoch
    assert result.convergence_epoch is None
    for snap in result.history:
        assert all(
            math.isfinite(v)
            for v in (snap.w, snap.b, snap.loss, snap.grad_w, snap.grad_b, snap.grad_norm)
        )


def test_suboptimal_angle_rotates_negative_gradient_and_descends_slower():
    generated = generate_dataset(
        DatasetConfig(n_samples=80, true_w=2.5, true_b=15.0, noise_std=2.0, x_min=-3.0, x_max=3.0, seed=42)
    )
    setup = SimulationSetup(
        dataset=generated.dataset,
        start=NeuronParams(w=-2.0, b=0.0),
        max_epochs=80,
        optimum=generated.optimum,
    )
    opt = run_gradient_descent(
        setup,
        ExperimentConfig(id="opt", label="Opt", learning_rate=0.05, strategy=Strategy.OPTIMAL_GRADIENT),
    )
    sub = run_gradient_descent(
        setup,
        ExperimentConfig(
            id="sub",
            label="Sub",
            learning_rate=0.05,
            strategy=Strategy.SUBOPTIMAL_ANGLE,
            angle_deviation_deg=60.0,
        ),
    )

    # Descenso local: -∇L tiene menor derivada direccional que la dirección rotada θ
    g0_w, g0_b = opt.history[0].grad_w, opt.history[0].grad_b
    d_opt = compute_step_direction(Strategy.OPTIMAL_GRADIENT, 0, g0_w, g0_b, 0.0)
    d_sub = compute_step_direction(Strategy.SUBOPTIMAL_ANGLE, 0, g0_w, g0_b, 60.0)
    dir_deriv_opt = g0_w * d_opt[0] + g0_b * d_opt[1]
    dir_deriv_sub = g0_w * d_sub[0] + g0_b * d_sub[1]
    assert dir_deriv_opt < dir_deriv_sub < 0

    assert sub.final.loss < sub.history[0].loss
    assert opt.distance_to_optimum < sub.distance_to_optimum


def test_coordinate_descent_alternates_parameter_updates():
    d_even = compute_step_direction(Strategy.COORDINATE_DESCENT, 0, 4.0, -2.0, 0.0)
    d_odd = compute_step_direction(Strategy.COORDINATE_DESCENT, 1, 4.0, -2.0, 0.0)
    assert d_even == (-4.0, 0.0)
    assert d_odd == (0.0, 2.0)


def test_loss_surface_orientation_matches_plotly_convention():
    generated = generate_dataset(
        DatasetConfig(n_samples=40, true_w=2.0, true_b=10.0, noise_std=1.0, seed=11)
    )
    bounds = SurfaceBounds(w_min=-2.0, w_max=6.0, b_min=0.0, b_max=20.0)
    grid = compute_loss_surface(generated.dataset, bounds, grid_size=15)

    assert grid.w_axis.shape == (15,)
    assert grid.b_axis.shape == (15,)
    assert grid.loss_matrix.shape == (15, 15)

    # loss_matrix[j][i] == L(w_axis[i], b_axis[j])
    for j in (0, 7, 14):
        for i in (0, 5, 14):
            expected = compute_mse_loss(
                generated.dataset, float(grid.w_axis[i]), float(grid.b_axis[j])
            )
            assert math.isclose(float(grid.loss_matrix[j, i]), expected, rel_tol=1e-12)


def test_domain_validation_and_numerical_guards():
    with pytest.raises(InvalidParameterError):
        Dataset(x=np.array([[1.0, 2.0]]), y=np.array([1.0, 2.0]))
    with pytest.raises(InvalidParameterError):
        Dataset(x=np.array([1.0, 2.0]), y=np.array([1.0]))
    with pytest.raises(InvalidParameterError):
        Dataset(x=np.array([1.0]), y=np.array([1.0]))
    with pytest.raises(InvalidParameterError):
        Dataset(x=np.array([1.0, float("nan")]), y=np.array([1.0, 2.0]))
    with pytest.raises(InvalidParameterError):
        compute_ols_optimum(Dataset(x=np.array([3.0, 3.0, 3.0]), y=np.array([1.0, 2.0, 3.0])))
    with pytest.raises(InvalidParameterError):
        generate_dataset(DatasetConfig(n_samples=1, true_w=1.0, true_b=0.0, noise_std=1.0))
    with pytest.raises(InvalidParameterError):
        generate_dataset(DatasetConfig(n_samples=10, true_w=1.0, true_b=0.0, noise_std=-1.0))
    with pytest.raises(InvalidParameterError):
        generate_dataset(
            DatasetConfig(n_samples=10, true_w=1.0, true_b=0.0, noise_std=1.0, x_min=5.0, x_max=5.0)
        )
    with pytest.raises(NumericalInstabilityError):
        ensure_finite(float("inf"), "x")
    with pytest.raises(NumericalInstabilityError):
        ensure_finite(np.array([1.0, float("nan")]), "arr")
    err = DomainError("custom", code="CUSTOM_CODE")
    assert err.code == "CUSTOM_CODE"

    ds = generate_dataset(DatasetConfig(n_samples=20, true_w=2.0, true_b=1.0, noise_std=0.5, seed=1))
    with pytest.raises(InvalidParameterError):
        compute_loss_surface(ds.dataset, SurfaceBounds(0.0, 1.0, 0.0, 1.0), grid_size=1)
    with pytest.raises(InvalidParameterError):
        compute_loss_surface(ds.dataset, SurfaceBounds(2.0, 1.0, 0.0, 1.0), grid_size=10)
    with pytest.raises(InvalidParameterError):
        compute_loss_surface(ds.dataset, SurfaceBounds(0.0, 1.0, 2.0, 1.0), grid_size=10)

    setup = SimulationSetup(ds.dataset, NeuronParams(0.0, 0.0), 10, ds.optimum)
    with pytest.raises(InvalidParameterError):
        run_gradient_descent(
            setup,
            ExperimentConfig(id="bad", label="Bad", learning_rate=0.0, strategy=Strategy.OPTIMAL_GRADIENT),
        )
    with pytest.raises(InvalidParameterError):
        run_gradient_descent(
            setup,
            ExperimentConfig(
                id="bad_ang",
                label="Bad Angle",
                learning_rate=0.01,
                strategy=Strategy.SUBOPTIMAL_ANGLE,
                angle_deviation_deg=0.0,
            ),
        )
    with pytest.raises(NumericalInstabilityError):
        run_gradient_descent(
            SimulationSetup(ds.dataset, NeuronParams(float("nan"), 0.0), 10, ds.optimum),
            ExperimentConfig(id="nan", label="NaN", learning_rate=0.01, strategy=Strategy.OPTIMAL_GRADIENT),
        )
