# MNML — Mono Neuronal Machine Learning

Laboratorio web interactivo estilo SaaS que entrena **desde cero** (Python + NumPy puro, sin librerías de ML) una neurona artificial lineal ($\hat{y} = w \cdot x + b$) mediante Descenso del Gradiente, comparando en tiempo real la dirección óptima ($-\nabla L$) contra tasas de aprendizaje ($\alpha$) mal calibradas, direcciones desviadas por ángulo ($\theta$) y descenso por coordenadas.

## Arquitectura

- **Backend (`backend/`)** — FastAPI + Pydantic v2 + NumPy puro bajo **Arquitectura Hexagonal**:
  - `app/domain/`: núcleo matemático puro (0 imports web) — OLS analítico, MSE, gradiente analítico, descenso del gradiente con 3 estrategias y guardas RN-04/05/06, y malla vectorizada $L(w, b)$.
  - `app/application/`: casos de uso (`GenerateDatasetUseCase`, `RunComparisonSimulationUseCase`, `ComputeLossSurfaceUseCase`).
  - `app/infrastructure/`: esquemas Pydantic v2, catálogo de presets calibrados, routers `/api/v1/*`, CORS y manejo global de errores.
- **Frontend (`frontend/`)** — React + TypeScript + Vite + Tailwind CSS + Zustand + Plotly.js bajo **MVVM**:
  - 100 % impulsado por la API REST (`/api/v1/*`), sin datos ni gráficas hardcodeadas ni mocks locales.
  - 3 gráficas Plotly sincronizadas época a época (`RegressionPlot2D`, `LossLandscapePlot` 2D/3D, `LossCurvePlot` lineal/log) con barra de reproducción temporal y métricas en vivo.

## Ejecución local

### Backend
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Pruebas y cobertura del núcleo matemático:
```bash
cd backend
pytest -v --cov=app/domain --cov-report=term-missing
```

### Frontend
```bash
cd frontend
npm ci
cp .env.example .env.local   # Configurar VITE_API_BASE_URL
npm run dev
```

## Endpoints `/api/v1`

- `GET /api/v1/health` — Estado del servicio.
- `GET /api/v1/presets` — Escenarios SaaS preconfigurados (`server_latency`, `users_ram`, `traffic_cpu`).
- `POST /api/v1/datasets/generate` — Genera dataset sintético con ruido gaussiano y óptimo OLS exacto.
- `POST /api/v1/simulations/train` — Entrena 1 a 3 trayectorias simultáneas desde el mismo $(w_0, b_0)$.
- `POST /api/v1/simulations/loss-surface` — Evalúa la malla $L(w, b)$ para contorno 2D y superficie 3D.
