from fastapi.testclient import TestClient

from app.domain.errors import NumericalInstabilityError
from app.main import create_app


def build_app_with_failing_routes():
    app = create_app()

    @app.get("/boom")
    def boom():
        raise RuntimeError("fallo inesperado")

    @app.get("/unstable")
    def unstable():
        raise NumericalInstabilityError("La simulación generó valores infinitos.")

    return app


def test_domain_error_is_translated_to_400_with_the_contract_body():
    client = TestClient(build_app_with_failing_routes())

    response = client.get("/unstable")

    assert response.status_code == 400
    assert response.json() == {
        "error": "NUMERICAL_INSTABILITY",
        "message": "La simulación generó valores infinitos.",
        "details": None,
    }


def test_unexpected_error_is_translated_to_500_without_leaking_internals():
    client = TestClient(build_app_with_failing_routes(), raise_server_exceptions=False)

    response = client.get("/boom")

    body = response.json()
    assert response.status_code == 500
    assert body["error"] == "INTERNAL_SERVER_ERROR"
    assert "fallo inesperado" not in response.text
    assert body["details"].startswith("Traceback id: ")
