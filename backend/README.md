# MNML — Backend (FastAPI · Arquitectura Hexagonal)

## Ejecutar

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API: http://localhost:8000/api/v1
- Swagger UI: http://localhost:8000/docs
- Contrato OpenAPI 3.1: http://localhost:8000/openapi.json

## Pruebas

```bash
pytest                                  # suite completa
pytest --cov=app/domain --cov-report=term   # cobertura del motor (RNF-07: >= 85 %)
```

## Configuración

| Variable            | Por defecto                                      | Uso                                    |
|---------------------|--------------------------------------------------|----------------------------------------|
| `MNML_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173`    | Orígenes permitidos, separados por coma (agregar el dominio de Vercel en producción). |

Despliegue en Render: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

## Estructura y regla de dependencias

Las dependencias apuntan siempre hacia adentro: `infrastructure → application → domain`.

```
app/
├── main.py                  # Ensambla CORS, errores y rutas (create_app)
├── domain/                  # Emmanuel · Python + NumPy puro, 0 imports web
│   ├── entities.py          # Dataclasses inmutables y enums
│   ├── errors.py            # DomainError → InvalidParameter / NumericalInstability
│   ├── numerics.py          # Guarda ensure_finite
│   ├── dataset_generator.py # Datos sintéticos + solución OLS
│   ├── loss_function.py     # MSE y gradiente analítico
│   ├── gradient_descent.py  # 3 estrategias, convergencia y divergencia (RN-04/05/06)
│   └── loss_surface.py      # Malla L(w, b) vectorizada
├── application/             # Wili · un caso de uso por flujo, sin HTTP ni Pydantic
└── infrastructure/          # Wili · adaptadores
    ├── settings.py          # Constantes y variables de entorno
    ├── error_handlers.py    # DomainError → 400 · Exception → 500
    ├── mappers.py           # DTO (Pydantic) <-> dominio. Única frontera entre ambos
    ├── schemas/             # DTOs Pydantic v2 (validación del contrato)
    ├── presets/             # Catálogo estático de escenarios
    └── api/                 # Dependencias FastAPI y routers /api/v1
```

Flujo de una petición: **router → mapper (DTO→dominio) → caso de uso → dominio → mapper (dominio→DTO) → respuesta**.

## Decisiones tomadas donde los documentos se contradicen

| Tema | Decisión |
|------|----------|
| Rutas | Las del contrato: `/datasets/generate`, `/simulations/train`, `/simulations/loss-surface` (solo POST). |
| Divergencia | `L > 1e9` o valores no finitos → `status: "diverged"` con **HTTP 200** (RN-04, RNF-02). El 400 `NUMERICAL_INSTABILITY` queda solo para cuando no hay ni una época representable. |
| Convergencia | RN-05: `‖∇L‖ < 1e-4` o `|ΔL| < 1e-6` durante 5 épocas. |
| MSE | `1/N` (el `1/(2N)` del contrato choca con los gradientes y con `min_loss`). |
| Límites de la malla | Los envía el cliente (contrato); RN-09 (cálculo automático con 20 % de margen) no está implementada en el backend. |
| Presets | Los 3 escenarios SaaS (`server_latency`, `users_ram`, `traffic_cpu`) están calibrados en `x ∈ [0, 10]` y cumplen íntegramente los esquemas de validación de los endpoints. |
| Rutas de carpetas | `backend/app/...` (documento de arquitectura). |
