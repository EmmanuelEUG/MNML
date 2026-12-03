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


def test_every_preset_runs_end_to_end_without_validation_errors(client):
    presets_response = client.get(f"{API}/presets")
    assert presets_response.status_code == 200
    presets = presets_response.json()
    assert len(presets) == 3

    for preset in presets:
        ds_resp = client.post(
            f"{API}/datasets/generate",
            json=preset["default_dataset_params"],
        )
        assert ds_resp.status_code == 200, f"Preset {preset['id']} falló en /datasets/generate: {ds_resp.text}"
        ds_body = ds_resp.json()

        train_resp = client.post(
            f"{API}/simulations/train",
            json={
                "points": ds_body["points"],
                "initial_w": preset["default_initial_params"]["initial_w"],
                "initial_b": preset["default_initial_params"]["initial_b"],
                "epochs": preset["default_initial_params"]["epochs"],
                "experiments": preset["recommended_experiments"],
            },
        )
        assert train_resp.status_code == 200, f"Preset {preset['id']} falló en /simulations/train: {train_resp.text}"
        train_body = train_resp.json()
        assert len(train_body["results"]) == len(preset["recommended_experiments"])

        w_opt = ds_body["analytical_optimum"]["w_opt"]
        b_opt = ds_body["analytical_optimum"]["b_opt"]
        w0 = preset["default_initial_params"]["initial_w"]
        b0 = preset["default_initial_params"]["initial_b"]
        surf_resp = client.post(
            f"{API}/simulations/loss-surface",
            json={
                "points": ds_body["points"],
                "w_min": min(w0, w_opt) - 2.0,
                "w_max": max(w0, w_opt) + 2.0,
                "b_min": min(b0, b_opt) - 5.0,
                "b_max": max(b0, b_opt) + 5.0,
                "grid_size": 25,
            },
        )
        assert surf_resp.status_code == 200, f"Preset {preset['id']} falló en /simulations/loss-surface: {surf_resp.text}"
