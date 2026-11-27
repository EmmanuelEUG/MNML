import json
import time

import pytest

from tests.conftest import API

TRAIN_URL = f"{API}/simulations/train"
SURFACE_URL = f"{API}/simulations/loss-surface"
LATENCY_BUDGET_SECONDS = 0.3  # RNF-01


def experiment(exp_id, learning_rate, strategy="optimal_gradient", angle=0.0):
    return {"id": exp_id, "label": exp_id, "learning_rate": learning_rate,
            "strategy": strategy, "angle_deviation_deg": angle}


def train_payload(points, experiments, epochs=100):
    return {"points": points, "initial_w": -2.0, "initial_b": 0.0,
            "epochs": epochs, "experiments": experiments}


def reject_non_finite_constant(name):
    raise AssertionError(f"La respuesta JSON contiene {name}")


def test_train_returns_one_trajectory_per_experiment(client, demo_points):
    payload = train_payload(demo_points, [
        experiment("fast", 0.018),
        experiment("slow", 0.001),
        experiment("rotated", 0.018, "suboptimal_angle", 60.0),
    ])

    response = client.post(TRAIN_URL, json=payload)

    body = response.json()
    assert response.status_code == 200
    assert body["simulation_id"].startswith("sim_")
    assert [r["experiment_id"] for r in body["results"]] == ["fast", "slow", "rotated"]
    for result in body["results"]:
        assert result["history"][0]["epoch"] == 0
        assert result["history"][0]["w"] == -2.0  # RN-02: mismo punto inicial


def test_divergence_returns_200_with_safe_numbers(client, demo_points):
    payload = train_payload(demo_points, [experiment("boom", 0.055)])

    response = client.post(TRAIN_URL, json=payload)

    assert response.status_code == 200
    body = json.loads(response.text, parse_constant=reject_non_finite_constant)
    result = body["results"][0]
    assert result["status"] == "diverged"
    assert result["divergence_epoch"] == result["history"][-1]["epoch"]


def test_train_is_deterministic(client, demo_points):
    payload = train_payload(demo_points, [experiment("a", 0.018)])

    first = client.post(TRAIN_URL, json=payload).json()["results"]
    second = client.post(TRAIN_URL, json=payload).json()["results"]

    assert first == second


def test_invalid_learning_rate_returns_422_with_the_failing_location(client, demo_points):
    payload = train_payload(demo_points, [experiment("a", 0.00001)])

    response = client.post(TRAIN_URL, json=payload)

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "experiments", 0, "learning_rate"]


@pytest.mark.parametrize(
    "experiments",
    [
        [],
        [experiment(f"e{i}", 0.01) for i in range(4)],
        [experiment("same", 0.01), experiment("same", 0.02)],
        [experiment("a", 0.01, "suboptimal_angle", 0.0)],
        [experiment("a", 0.01, "suboptimal_angle", 90.0)],
        [experiment("a", 0.01, "unknown_strategy")],
    ],
    ids=["none", "four", "duplicate-ids", "angle-zero", "angle-90", "bad-strategy"],
)
def test_invalid_experiment_lists_return_422(client, demo_points, experiments):
    response = client.post(TRAIN_URL, json=train_payload(demo_points, experiments))

    assert response.status_code == 422


def test_too_few_points_return_422(client, demo_points):
    response = client.post(TRAIN_URL, json=train_payload(demo_points[:5], [experiment("a", 0.01)]))

    assert response.status_code == 422


def test_dataset_without_x_variance_returns_400(client):
    points = [{"x": 1.0, "y": float(i)} for i in range(10)]

    response = client.post(TRAIN_URL, json=train_payload(points, [experiment("a", 0.01)]))

    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_PARAMETER"


def test_train_meets_latency_budget_with_maximum_load(client):
    """RNF-01: 3 trayectorias × 500 épocas × 500 puntos en < 300 ms."""
    points = client.post(f"{API}/datasets/generate", json={"n_samples": 500, "seed": 1}).json()["points"]
    payload = train_payload(points, [
        experiment("a", 0.0001),
        experiment("b", 0.0001, "suboptimal_angle", 30.0),
        experiment("c", 0.0001, "coordinate_descent"),
    ], epochs=500)
    client.post(TRAIN_URL, json=payload)  # calentamiento

    started = time.perf_counter()
    response = client.post(TRAIN_URL, json=payload)
    elapsed = time.perf_counter() - started

    assert response.status_code == 200
    assert elapsed < LATENCY_BUDGET_SECONDS


def test_loss_surface_returns_matrix_with_the_documented_orientation(client, demo_points):
    payload = {"points": demo_points, "w_min": -5.0, "w_max": 10.0,
               "b_min": -10.0, "b_max": 40.0, "grid_size": 20}

    response = client.post(SURFACE_URL, json=payload)

    body = response.json()
    assert response.status_code == 200
    assert len(body["w_axis"]) == len(body["b_axis"]) == 20
    assert len(body["loss_matrix"]) == 20 and len(body["loss_matrix"][0]) == 20
    assert body["min_loss_in_grid"] <= body["max_loss_in_grid"]


@pytest.mark.parametrize(
    "override",
    [{"w_min": 10.0, "w_max": 10.0}, {"b_min": 50.0, "b_max": 0.0}, {"grid_size": 14}, {"grid_size": 61}],
    ids=["w-range", "b-range", "grid-too-small", "grid-too-big"],
)
def test_invalid_surface_requests_return_422(client, demo_points, override):
    payload = {"points": demo_points, "w_min": -5.0, "w_max": 10.0,
               "b_min": -10.0, "b_max": 40.0, **override}

    assert client.post(SURFACE_URL, json=payload).status_code == 422
