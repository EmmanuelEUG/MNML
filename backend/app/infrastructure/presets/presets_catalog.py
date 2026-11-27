"""Catálogo estático (en memoria) de escenarios SaaS preconfigurados."""

from app.domain.entities import Strategy
from app.infrastructure.schemas.preset_schemas import (
    PresetDatasetParams,
    PresetExperiment,
    PresetInitialParams,
    PresetSchema,
)

PRESETS_CATALOG: tuple[PresetSchema, ...] = (
    PresetSchema(
        id="server_latency",
        name="Latencia de Servidores vs Concurrencia",
        description=(
            "Modela el tiempo de respuesta de la API (ms) según la cantidad "
            "de peticiones concurrentes por segundo."
        ),
        x_label="Peticiones Simultáneas",
        y_label="Latencia",
        x_unit="req/s",
        y_unit="ms",
        default_dataset_params=PresetDatasetParams(
            n_samples=100, true_w=2.5, true_b=15.0, noise_std=3.0,
            x_min=0.0, x_max=50.0, seed=42,
        ),
        default_initial_params=PresetInitialParams(
            initial_w=-10.0, initial_b=80.0, epochs=150
        ),
        recommended_experiments=[
            PresetExperiment(
                id="exp_opt", label="Tasa de Aprendizaje Óptima",
                learning_rate=0.0005, strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
            PresetExperiment(
                id="exp_sub", label="Dirección Desviada 45°",
                learning_rate=0.0005, strategy=Strategy.SUBOPTIMAL_ANGLE,
                angle_deviation_deg=45.0,
            ),
        ],
    ),
    PresetSchema(
        id="users_ram",
        name="Consumo de RAM vs Usuarios Activos",
        description=(
            "Estima el consumo total de memoria RAM (MB) en función del "
            "número de usuarios sesionados."
        ),
        x_label="Usuarios Activos",
        y_label="Memoria RAM",
        x_unit="usuarios",
        y_unit="MB",
        default_dataset_params=PresetDatasetParams(
            n_samples=80, true_w=1.2, true_b=512.0, noise_std=15.0,
            x_min=0.0, x_max=500.0, seed=101,
        ),
        default_initial_params=PresetInitialParams(
            initial_w=5.0, initial_b=200.0, epochs=200
        ),
        recommended_experiments=[
            PresetExperiment(
                id="exp_ram_1", label="Aprendizaje Convergente",
                learning_rate=0.00001, strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
        ],
    ),
    PresetSchema(
        id="traffic_cpu",
        name="Carga de CPU vs Tráfico Entrante",
        description=(
            "Relación lineal entre el volumen de datos de entrada (GB/s) y "
            "la ocupación de procesamiento del procesador."
        ),
        x_label="Tráfico de Red",
        y_label="Carga CPU",
        x_unit="GB/s",
        y_unit="%",
        default_dataset_params=PresetDatasetParams(
            n_samples=60, true_w=8.5, true_b=5.0, noise_std=2.5,
            x_min=0.0, x_max=10.0, seed=777,
        ),
        default_initial_params=PresetInitialParams(
            initial_w=0.0, initial_b=0.0, epochs=100
        ),
        recommended_experiments=[
            PresetExperiment(
                id="exp_cpu_1", label="Gradiente Directo",
                learning_rate=0.01, strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
        ],
    ),
)
