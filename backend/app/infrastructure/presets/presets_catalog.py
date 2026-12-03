"""Catálogo estático (en memoria) de escenarios SaaS preconfigurados y calibrados."""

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
            "Modela el tiempo de respuesta de la API (ms) frente a la carga "
            "de peticiones concurrentes (×100 req/s) con ruido gaussiano."
        ),
        x_label="Carga de Servidor",
        y_label="Latencia",
        x_unit="×100 req/s",
        y_unit="ms",
        default_dataset_params=PresetDatasetParams(
            n_samples=80,
            true_w=2.5,
            true_b=15.0,
            noise_std=2.0,
            x_min=0.0,
            x_max=10.0,
            seed=42,
        ),
        default_initial_params=PresetInitialParams(
            initial_w=-2.0,
            initial_b=0.0,
            epochs=150,
        ),
        recommended_experiments=[
            PresetExperiment(
                id="exp_opt",
                label="Óptimo (-∇L, α=0.02)",
                learning_rate=0.02,
                strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
            PresetExperiment(
                id="exp_div",
                label="α Excesiva (α=0.055)",
                learning_rate=0.055,
                strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
            PresetExperiment(
                id="exp_sub",
                label="Dirección Desviada (+60°)",
                learning_rate=0.02,
                strategy=Strategy.SUBOPTIMAL_ANGLE,
                angle_deviation_deg=60.0,
            ),
        ],
    ),
    PresetSchema(
        id="users_ram",
        name="Consumo de RAM vs Usuarios Activos",
        description=(
            "Estima el consumo total de memoria RAM (MB) en función de los "
            "usuarios concurrentes normalizados (×100 usuarios)."
        ),
        x_label="Usuarios Activos",
        y_label="Memoria RAM",
        x_unit="×100 usuarios",
        y_unit="MB",
        default_dataset_params=PresetDatasetParams(
            n_samples=80,
            true_w=6.0,
            true_b=40.0,
            noise_std=3.5,
            x_min=0.0,
            x_max=10.0,
            seed=101,
        ),
        default_initial_params=PresetInitialParams(
            initial_w=-1.5,
            initial_b=10.0,
            epochs=150,
        ),
        recommended_experiments=[
            PresetExperiment(
                id="exp_ram_opt",
                label="Gradiente Óptimo (α=0.02)",
                learning_rate=0.02,
                strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
            PresetExperiment(
                id="exp_ram_slow",
                label="α Muy Baja (α=0.0015)",
                learning_rate=0.0015,
                strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
            PresetExperiment(
                id="exp_ram_coord",
                label="Descenso por Coordenadas",
                learning_rate=0.02,
                strategy=Strategy.COORDINATE_DESCENT,
                angle_deviation_deg=0.0,
            ),
        ],
    ),
    PresetSchema(
        id="traffic_cpu",
        name="Carga de CPU vs Tráfico Entrante",
        description=(
            "Relación lineal entre el volumen de tráfico de red (GB/s) y "
            "la ocupación del procesador (%)."
        ),
        x_label="Tráfico de Red",
        y_label="Carga CPU",
        x_unit="GB/s",
        y_unit="%",
        default_dataset_params=PresetDatasetParams(
            n_samples=60,
            true_w=8.5,
            true_b=5.0,
            noise_std=2.5,
            x_min=0.0,
            x_max=10.0,
            seed=777,
        ),
        default_initial_params=PresetInitialParams(
            initial_w=0.0,
            initial_b=-10.0,
            epochs=150,
        ),
        recommended_experiments=[
            PresetExperiment(
                id="exp_cpu_opt",
                label="Gradiente Directo (α=0.02)",
                learning_rate=0.02,
                strategy=Strategy.OPTIMAL_GRADIENT,
                angle_deviation_deg=0.0,
            ),
            PresetExperiment(
                id="exp_cpu_sub",
                label="Dirección Desviada (-65°)",
                learning_rate=0.02,
                strategy=Strategy.SUBOPTIMAL_ANGLE,
                angle_deviation_deg=-65.0,
            ),
        ],
    ),
)
