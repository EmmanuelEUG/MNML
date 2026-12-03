# MNML — Mono Neuronal Machine Learning

Laboratorio interactivo y análisis de **Cálculo Vectorial** que entrena **desde cero** (Python + NumPy puro, sin librerías de ML) una neurona artificial lineal ($\hat{y} = w \cdot x + b$) mediante Descenso del Gradiente, comparando en tiempo real la dirección óptima ($-\nabla L$) contra tasas de aprendizaje ($\alpha$) mal calibradas, direcciones rotadas por ángulo ($\theta$) y descenso por coordenadas.

## Despliegue en Producción

- **Aplicación Web (Vercel · HTTPS):** https://mnml-eight.vercel.app
- **API REST (AWS EC2):** http://107.23.62.118/api/v1/health
- **Documentación OpenAPI / Swagger UI:** http://107.23.62.118/docs

---

## Estructura del Repositorio

```text
MNML/
├── main.py                      # Script principal: ejecuta el motor vectorial, imprime métricas y exporta figuras PNG/PDF
├── calculo_vectorial.py         # Núcleo de Cálculo Vectorial puro en NumPy (MSE, ∇L, Hessiano H, D_u L, OLS, GD y malla)
├── graficas.py                  # Exportador de 6 figuras científicas (PNG 300 DPI + PDF vectorial) en latex/figuras/
├── requirements.txt             # Dependencias Python (numpy, matplotlib, fastapi, uvicorn, pydantic, pytest)
├── README.md                    # Documentación e instrucciones de ejecución
├── Reporte_MNML.pdf             # Reporte final compilado en PDF (archivo por aparte)
├── latex/                       # Código fuente del reporte en LaTeX
│   ├── reporte_mnml.tex         # Documento principal LaTeX (importa métricas generadas por Python)
│   ├── resultados_generados.tex # Macros numéricas generadas automáticamente por main.py
│   ├── bibliografia.bib         # Referencias bibliográficas en formato BibTeX
│   ├── reporte_mnml.pdf         # Copia del PDF dentro de la carpeta LaTeX
│   └── figuras/                 # Imágenes exportadas por Python en PNG (300 DPI) y PDF vectorial
├── backend/                     # API FastAPI (Arquitectura Hexagonal · desplegada en AWS EC2)
└── frontend/                    # Frontend Web SaaS (React + TypeScript + Plotly.js · MVVM · desplegado en Vercel)
```

---

## Instrucciones de Ejecución

### 1. Suite de Cálculo Vectorial y Exportación de Figuras (Python CLI)

```bash
python3 -m venv .venv
source .venv/bin/activate        # En Windows: .venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

Al ejecutar `python main.py`:
- Calcula desde cero los 3 escenarios calibrados (`server_latency`, `users_ram`, `traffic_cpu`) y el benchmark centrado (`x ∈ [-3, 3]`).
- Imprime en consola el óptimo analítico OLS $(w^*, b^*, L^*)$, el análisis del Hessiano ($\det(H)$, $\lambda_{\min}$, $\lambda_{\max}$, $\kappa$, $\alpha_{\text{crítico}}$) y el desempeño de cada trayectoria.
- Exporta las 6 figuras en formatos `.png` (300 DPI) y `.pdf` en `latex/figuras/`.
- Actualiza `latex/resultados_generados.tex` con todas las cifras exactas para el reporte LaTeX (cero valores hardcodeados).

### 2. Compilación del Reporte en LaTeX

Con `tectonic` (compilación en un paso con BibTeX):
```bash
cd latex
tectonic reporte_mnml.tex
cp reporte_mnml.pdf ../Reporte_MNML.pdf
```

O con TeX Live clásico (`pdflatex` + `bibtex`):
```bash
cd latex
pdflatex reporte_mnml.tex
bibtex reporte_mnml
pdflatex reporte_mnml.tex
pdflatex reporte_mnml.tex
cp reporte_mnml.pdf ../Reporte_MNML.pdf
```

### 3. Backend FastAPI (API REST `/api/v1`)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Pruebas automatizadas y cobertura del núcleo matemático (44 pruebas, 95 % de cobertura en `app/domain/`):
```bash
cd backend
pytest -v --cov=app/domain --cov-report=term-missing
```

### 4. Frontend Web SaaS (React + Vite + Plotly.js)

```bash
cd frontend
npm ci
cp .env.example .env.local   # Configurar VITE_API_BASE_URL (por defecto http://localhost:8000)
npm run dev
```

---

## Endpoints `/api/v1`

- `GET /api/v1/health` — Estado del servicio.
- `GET /api/v1/presets` — Escenarios SaaS preconfigurados (`server_latency`, `users_ram`, `traffic_cpu`).
- `POST /api/v1/datasets/generate` — Genera dataset sintético con ruido gaussiano y óptimo OLS exacto.
- `POST /api/v1/simulations/train` — Entrena 1 a 3 trayectorias simultáneas desde el mismo $(w_0, b_0)$.
- `POST /api/v1/simulations/loss-surface` — Evalúa la malla $L(w, b)$ para contorno 2D y superficie 3D.

---

## Integrantes del Equipo

- **Emmanuel (`EmmanuelEUG`)** — Núcleo matemático, Cálculo Vectorial, Integración y Despliegue
- **Willians (`Willians1-c`)** — Arquitectura Backend FastAPI (Aplicación e Infraestructura)
- **Edu Emiliano (`EduEmilianoMA`)** — Frontend Web SaaS (React, TypeScript, Plotly.js, MVVM)
