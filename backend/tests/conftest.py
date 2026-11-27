import pytest
from fastapi.testclient import TestClient

from app.main import create_app

API = "/api/v1"


@pytest.fixture(scope="session")
def client() -> TestClient:
    return TestClient(create_app())


@pytest.fixture(scope="session")
def demo_points(client: TestClient) -> list[dict]:
    """Dataset de la demo calibrada (N=80, w=2.5, b=15, σ=2, seed=42)."""
    response = client.post(
        f"{API}/datasets/generate",
        json={"n_samples": 80, "true_w": 2.5, "true_b": 15.0, "noise_std": 2.0, "seed": 42},
    )
    return response.json()["points"]
