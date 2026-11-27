import pytest

from tests.conftest import API

URL = f"{API}/datasets/generate"


def test_generate_dataset_returns_points_optimum_and_metadata(client):
    response = client.post(URL, json={"n_samples": 80, "seed": 42})

    body = response.json()
    assert response.status_code == 200
    assert body["dataset_id"].startswith("ds_synth_")
    assert len(body["points"]) == 80
    assert set(body["analytical_optimum"]) == {"w_opt", "b_opt", "min_loss"}
    assert body["metadata"]["seed"] == 42 and body["metadata"]["n_samples"] == 80


def test_same_seed_returns_identical_points_and_optimum(client):
    payload = {"n_samples": 60, "noise_std": 3.0, "seed": 123}

    first = client.post(URL, json=payload).json()
    second = client.post(URL, json=payload).json()

    assert first["points"] == second["points"]
    assert first["analytical_optimum"] == second["analytical_optimum"]


@pytest.mark.parametrize(
    ("invalid_field", "invalid_value"),
    [
        ("n_samples", 5),
        ("n_samples", 501),
        ("noise_std", -1.0),
        ("noise_std", 20.5),
        ("true_w", 51.0),
        ("x_max", 0.0),  # no es mayor que x_min=0.0
    ],
)
def test_out_of_range_parameters_return_422(client, invalid_field, invalid_value):
    response = client.post(URL, json={invalid_field: invalid_value})

    assert response.status_code == 422
    assert "detail" in response.json()


def test_unknown_fields_are_rejected(client):
    assert client.post(URL, json={"n_sample": 80}).status_code == 422
