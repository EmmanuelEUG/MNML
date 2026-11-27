from tests.conftest import API

ALLOWED_ORIGIN = "http://localhost:5173"


def test_health_reports_service_status(client):
    response = client.get(f"{API}/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "MNML-API", "version": "1.0.0"}


def test_presets_catalog_contains_the_three_saas_scenarios(client):
    response = client.get(f"{API}/presets")

    assert response.status_code == 200
    assert [p["id"] for p in response.json()] == ["server_latency", "users_ram", "traffic_cpu"]


def test_cors_allows_the_frontend_origin(client):
    response = client.get(f"{API}/health", headers={"Origin": ALLOWED_ORIGIN})

    assert response.headers["access-control-allow-origin"] == ALLOWED_ORIGIN


def test_cors_preflight_allows_post_with_json(client):
    response = client.options(
        f"{API}/simulations/train",
        headers={
            "Origin": ALLOWED_ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ALLOWED_ORIGIN


def test_cors_does_not_allow_unknown_origins(client):
    response = client.get(f"{API}/health", headers={"Origin": "http://evil.example"})

    assert "access-control-allow-origin" not in response.headers


def test_openapi_documentation_is_exposed(client):
    assert client.get("/docs").status_code == 200
    assert client.get("/openapi.json").json()["openapi"].startswith("3.1")
