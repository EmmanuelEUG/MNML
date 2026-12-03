"""Generación y exportación de figuras científicas (PNG 300 DPI + PDF vectorial).

Todas las gráficas se construyen exclusivamente a partir de los resultados
numéricos calculados por `calculo_vectorial.py` (cero datos hardcodeados).
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from calculo_vectorial import (
    AnalyticalOptimum,
    Dataset,
    ScenarioSpec,
    SurfaceGrid,
    TrainingStatus,
    TrajectoryResult,
    compute_directional_derivative,
    compute_loss_surface_and_field,
)

PALETTE = ["#0284c7", "#e11d48", "#7c3aed"]
OLS_COLOR = "#059669"
START_COLOR = "#d97706"


def _configure_style() -> None:
    plt.rcParams.update(
        {
            "figure.dpi": 150,
            "savefig.dpi": 300,
            "font.family": "DejaVu Sans",
            "font.size": 10,
            "axes.titlesize": 11,
            "axes.titleweight": "bold",
            "axes.labelsize": 10,
            "axes.edgecolor": "#334155",
            "axes.grid": True,
            "grid.alpha": 0.25,
            "grid.linestyle": "--",
            "legend.framealpha": 0.92,
            "legend.fontsize": 8.5,
        }
    )


def _save_figure(fig: plt.Figure, output_dir: Path, stem: str) -> tuple[Path, Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    png_path = output_dir / f"{stem}.png"
    pdf_path = output_dir / f"{stem}.pdf"
    fig.savefig(png_path, bbox_inches="tight", dpi=300)
    fig.savefig(pdf_path, bbox_inches="tight")
    plt.close(fig)
    return png_path, pdf_path


def _surface_bounds_for_trajectories(
    optimum: AnalyticalOptimum,
    initial_w: float,
    initial_b: float,
    results: Sequence[TrajectoryResult],
) -> tuple[float, float, float, float]:
    w_vals = [optimum.w_opt, initial_w]
    b_vals = [optimum.b_opt, initial_b]
    base_w = max(abs(optimum.w_opt - initial_w), 2.0)
    base_b = max(abs(optimum.b_opt - initial_b), 5.0)
    for traj in results:
        if traj.status is TrainingStatus.DIVERGED:
            continue
        for snap in traj.history:
            if abs(snap.w - optimum.w_opt) <= 3.0 * base_w:
                w_vals.append(snap.w)
            if abs(snap.b - optimum.b_opt) <= 3.0 * base_b:
                b_vals.append(snap.b)
    w_min, w_max = min(w_vals), max(w_vals)
    b_min, b_max = min(b_vals), max(b_vals)
    dw = max(w_max - w_min, 2.0) * 0.25
    db = max(b_max - b_min, 5.0) * 0.25
    return w_min - dw, w_max + dw, b_min - db, b_max + db


def plot_regression_fit(
    scenario: ScenarioSpec,
    dataset: Dataset,
    optimum: AnalyticalOptimum,
    results: Sequence[TrajectoryResult],
    output_dir: Path,
) -> tuple[Path, Path]:
    """Figura 1: Dispersión de datos, recta óptima OLS y evolución de la neurona lineal."""
    _configure_style()
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.4))

    x_line = np.linspace(float(np.min(dataset.x)), float(np.max(dataset.x)), 200)
    y_min = float(np.min(dataset.y))
    y_max = float(np.max(dataset.y))
    y_pad = max((y_max - y_min) * 0.28, 3.0)

    # Panel A: Evolución temporal de la trayectoria óptima
    ax = axes[0]
    ax.scatter(
        dataset.x, dataset.y, s=26, color="#64748b", alpha=0.72,
        edgecolors="#0f172a", linewidths=0.4, label="Datos observados $(x_i, y_i)$",
    )
    ax.plot(
        x_line, optimum.w_opt * x_line + optimum.b_opt,
        color=OLS_COLOR, linestyle="--", linewidth=2.2,
        label=f"Óptimo OLS ($w^*={optimum.w_opt:.2f}, b^*={optimum.b_opt:.2f}$)",
    )
    opt_traj = results[0]
    epoch_marks = [0, 1, 5, 30, len(opt_traj.history) - 1]
    alphas = [0.35, 0.5, 0.65, 0.82, 1.0]
    colors_evo = ["#94a3b8", "#38bdf8", "#0ea5e9", "#0284c7", "#0369a1"]
    for ep, alpha_v, col in zip(epoch_marks, alphas, colors_evo):
        snap = opt_traj.history[min(ep, len(opt_traj.history) - 1)]
        ax.plot(
            x_line, snap.w * x_line + snap.b,
            color=col, alpha=alpha_v, linewidth=1.8 if ep == epoch_marks[-1] else 1.2,
            label=f"Época $t={snap.epoch}$ ($L={snap.loss:.1f}$)",
        )
    ax.set_ylim(y_min - y_pad, y_max + y_pad)
    ax.set_title("(a) Evolución del ajuste lineal ($-\\nabla L$)")
    ax.set_xlabel(f"{scenario.x_label} ({scenario.x_unit})")
    ax.set_ylabel(f"{scenario.y_label} ({scenario.y_unit})")
    ax.legend(loc="upper left", fontsize=7.5)

    # Panel B: Comparativa final entre estrategias
    ax2 = axes[1]
    ax2.scatter(
        dataset.x, dataset.y, s=26, color="#64748b", alpha=0.68,
        edgecolors="#0f172a", linewidths=0.4, label="Datos observados",
    )
    ax2.plot(
        x_line, optimum.w_opt * x_line + optimum.b_opt,
        color=OLS_COLOR, linestyle="--", linewidth=2.2, label="Óptimo OLS",
    )
    for idx, traj in enumerate(results):
        col = PALETTE[idx % len(PALETTE)]
        if traj.status is TrainingStatus.DIVERGED:
            snap = traj.history[min(2, len(traj.history) - 1)]
            ax2.plot(
                x_line, snap.w * x_line + snap.b,
                color=col, linestyle=":", linewidth=1.8,
                label=f"{traj.label} (divergió en $t={traj.divergence_epoch}$)",
            )
        else:
            snap = traj.final
            ax2.plot(
                x_line, snap.w * x_line + snap.b,
                color=col, linewidth=2.2,
                label=f"{traj.label} ($t={snap.epoch}, L={snap.loss:.2f}$)",
            )
    ax2.set_ylim(y_min - y_pad, y_max + y_pad)
    ax2.set_title("(b) Comparativa de estrategias en el plano $(x, y)$")
    ax2.set_xlabel(f"{scenario.x_label} ({scenario.x_unit})")
    ax2.set_ylabel(f"{scenario.y_label} ({scenario.y_unit})")
    ax2.legend(loc="upper left", fontsize=7.5)

    fig.suptitle(f"Escenario principal: {scenario.name}", fontsize=12, fontweight="bold", y=1.02)
    fig.tight_layout()
    return _save_figure(fig, output_dir, "fig1_ajuste_lineal")


def plot_contour_and_gradient_field(
    scenario: ScenarioSpec,
    dataset: Dataset,
    optimum: AnalyticalOptimum,
    results: Sequence[TrajectoryResult],
    output_dir: Path,
) -> tuple[SurfaceGrid, tuple[Path, Path]]:
    """Figura 2: Mapa de curvas de nivel L(w, b), campo vectorial -∇L y trayectorias."""
    _configure_style()
    w_min, w_max, b_min, b_max = _surface_bounds_for_trajectories(
        optimum, scenario.initial_w, scenario.initial_b, results
    )
    grid = compute_loss_surface_and_field(dataset, w_min, w_max, b_min, b_max, grid_size=70)

    fig, ax = plt.subplots(figsize=(8.2, 5.8))
    levels = np.geomspace(
        max(float(np.min(grid.loss_matrix)), 1e-2),
        float(np.max(grid.loss_matrix)),
        26,
    )
    cf = ax.contourf(grid.w_axis, grid.b_axis, grid.loss_matrix, levels=levels, cmap="viridis", alpha=0.86)
    ax.contour(grid.w_axis, grid.b_axis, grid.loss_matrix, levels=levels, colors="white", linewidths=0.4, alpha=0.4)
    cbar = fig.colorbar(cf, ax=ax, pad=0.02)
    cbar.set_label("Error Cuadrático Medio $L(w, b)$")

    # Campo vectorial normalizado -∇L / ||∇L||
    step = 5
    w_sub = grid.w_axis[::step]
    b_sub = grid.b_axis[::step]
    u = -grid.grad_w_matrix[::step, ::step]
    v = -grid.grad_b_matrix[::step, ::step]
    mag = np.hypot(u, v)
    mag = np.where(mag == 0.0, 1.0, mag)
    ax.quiver(
        w_sub, b_sub, u / mag, v / mag,
        color="#e2e8f0", alpha=0.55, scale=28, width=0.0025, headwidth=3.5,
    )

    # Trayectorias dentro de los límites de la malla
    for idx, traj in enumerate(results):
        col = PALETTE[idx % len(PALETTE)]
        pts = [
            s for s in traj.history
            if w_min <= s.w <= w_max and b_min <= s.b <= b_max
        ]
        if not pts:
            continue
        ws = [s.w for s in pts]
        bs = [s.b for s in pts]
        ax.plot(ws, bs, color=col, linewidth=2.3, label=traj.label, zorder=4)
        ax.scatter([ws[-1]], [bs[-1]], color=col, edgecolors="white", s=48, zorder=5)

    ax.scatter(
        [scenario.initial_w], [scenario.initial_b],
        color=START_COLOR, marker="D", s=85, edgecolors="black", linewidths=0.9,
        zorder=6, label=f"Inicio $(w_0, b_0)=({scenario.initial_w:.1f}, {scenario.initial_b:.1f})$",
    )
    ax.scatter(
        [optimum.w_opt], [optimum.b_opt],
        color=OLS_COLOR, marker="*", s=190, edgecolors="black", linewidths=0.8,
        zorder=7, label=f"Óptimo $(w^*, b^*)=({optimum.w_opt:.2f}, {optimum.b_opt:.2f})$",
    )

    ax.set_xlim(w_min, w_max)
    ax.set_ylim(b_min, b_max)
    ax.set_title("Curvas de Nivel de $L(w, b)$, Campo Vectorial $-\\nabla L$ y Trayectorias")
    ax.set_xlabel("Peso $w$")
    ax.set_ylabel("Sesgo $b$")
    ax.legend(loc="lower right", fontsize=8)
    fig.tight_layout()
    paths = _save_figure(fig, output_dir, "fig2_contorno_campo_gradiente")
    return grid, paths


def plot_loss_surface_3d(
    scenario: ScenarioSpec,
    grid: SurfaceGrid,
    optimum: AnalyticalOptimum,
    results: Sequence[TrajectoryResult],
    output_dir: Path,
) -> tuple[Path, Path]:
    """Figura 3: Superficie paraboloide elíptica 3D L(w, b) con trayectorias de descenso."""
    _configure_style()
    fig = plt.figure(figsize=(8.6, 5.8))
    ax = fig.add_subplot(111, projection="3d")

    w_mesh, b_mesh = np.meshgrid(grid.w_axis, grid.b_axis)
    ax.plot_surface(
        w_mesh, b_mesh, grid.loss_matrix,
        cmap="viridis", alpha=0.72, edgecolor="none", antialiased=True,
    )

    z_max = float(np.max(grid.loss_matrix)) * 1.15
    w_min, w_max = float(grid.w_axis[0]), float(grid.w_axis[-1])
    b_min, b_max = float(grid.b_axis[0]), float(grid.b_axis[-1])

    for idx, traj in enumerate(results):
        col = PALETTE[idx % len(PALETTE)]
        pts = [
            s for s in traj.history
            if w_min <= s.w <= w_max and b_min <= s.b <= b_max and s.loss <= z_max
        ]
        if not pts:
            continue
        ax.plot(
            [s.w for s in pts],
            [s.b for s in pts],
            [s.loss for s in pts],
            color=col, linewidth=2.6, label=traj.label, zorder=10,
        )

    s0 = results[0].history[0]
    ax.scatter(
        [s0.w], [s0.b], [min(s0.loss, z_max)],
        color=START_COLOR, marker="D", s=60, edgecolors="black", label="Inicio $(w_0, b_0)$",
    )
    ax.scatter(
        [optimum.w_opt], [optimum.b_opt], [optimum.min_loss],
        color=OLS_COLOR, marker="*", s=160, edgecolors="black", label="Óptimo $(w^*, b^*)$",
    )

    ax.set_title(f"Superficie 3D del Campo Escalar $L(w, b)$ — {scenario.name}")
    ax.set_xlabel("Peso $w$", labelpad=8)
    ax.set_ylabel("Sesgo $b$", labelpad=8)
    ax.set_zlabel("Pérdida MSE $L(w, b)$", labelpad=8)
    ax.view_init(elev=28, azim=-128)
    ax.legend(loc="upper right", fontsize=8)
    fig.tight_layout()
    return _save_figure(fig, output_dir, "fig3_superficie_3d")


def plot_convergence_curves(
    scenario: ScenarioSpec,
    optimum: AnalyticalOptimum,
    results: Sequence[TrajectoryResult],
    output_dir: Path,
) -> tuple[Path, Path]:
    """Figura 4: Curvas de convergencia MSE vs época (escala lineal y logarítmica)."""
    _configure_style()
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.3))

    max_epoch = max(traj.history[-1].epoch for traj in results)

    # Panel A: Escala logarítmica (todas las trayectorias incluyendo divergencia)
    ax_log = axes[0]
    for idx, traj in enumerate(results):
        col = PALETTE[idx % len(PALETTE)]
        xs = [s.epoch for s in traj.history if s.loss > 0]
        ys = [s.loss for s in traj.history if s.loss > 0]
        ax_log.semilogy(xs, ys, color=col, linewidth=2.1, label=traj.label)
        if traj.status is TrainingStatus.DIVERGED:
            ax_log.scatter([xs[-1]], [ys[-1]], color=col, marker="X", s=70, zorder=5)
            ax_log.annotate(
                f"Corte RN-04\n(t={traj.divergence_epoch})",
                xy=(xs[-1], ys[-1]),
                xytext=(xs[-1] + 15, ys[-1] * 0.15),
                arrowprops={"arrowstyle": "->", "color": col},
                fontsize=8, color=col, fontweight="bold",
            )
    ax_log.axhline(
        optimum.min_loss, color=OLS_COLOR, linestyle="--", linewidth=1.6,
        label=f"Cota mínima OLS ($L^*={optimum.min_loss:.2f}$)",
    )
    ax_log.set_xlim(0, max_epoch)
    ax_log.set_title("(a) Evolución de $L(w_t, b_t)$ en escala logarítmica")
    ax_log.set_xlabel("Época $t$")
    ax_log.set_ylabel("Pérdida MSE $L(w_t, b_t)$ (log)")
    ax_log.legend(loc="best", fontsize=7.8)

    # Panel B: Escala lineal (trayectorias no divergentes)
    ax_lin = axes[1]
    for idx, traj in enumerate(results):
        if traj.status is TrainingStatus.DIVERGED:
            continue
        col = PALETTE[idx % len(PALETTE)]
        xs = [s.epoch for s in traj.history]
        ys = [s.loss for s in traj.history]
        ax_lin.plot(xs, ys, color=col, linewidth=2.1, label=traj.label)
    ax_lin.axhline(
        optimum.min_loss, color=OLS_COLOR, linestyle="--", linewidth=1.6,
        label=f"Cota mínima OLS ($L^*={optimum.min_loss:.2f}$)",
    )
    ax_lin.set_xlim(0, max_epoch)
    ax_lin.set_ylim(0, min(float(results[0].history[0].loss) * 0.08, 120.0))
    ax_lin.set_title("(b) Zoom lineal en zona de convergencia")
    ax_lin.set_xlabel("Época $t$")
    ax_lin.set_ylabel("Pérdida MSE $L(w_t, b_t)$")
    ax_lin.legend(loc="upper right", fontsize=8)

    fig.suptitle(f"Curvas de Convergencia y Estabilidad — {scenario.name}", fontsize=12, fontweight="bold", y=1.02)
    fig.tight_layout()
    return _save_figure(fig, output_dir, "fig4_curvas_convergencia")


def plot_additional_scenarios(
    scenarios_data: Sequence[tuple[ScenarioSpec, AnalyticalOptimum, Sequence[TrajectoryResult]]],
    output_dir: Path,
) -> tuple[Path, Path]:
    """Figura 5: Comparativa de convergencia en los escenarios secundarios (RAM y CPU)."""
    _configure_style()
    fig, axes = plt.subplots(1, len(scenarios_data), figsize=(11.5, 4.3))
    if len(scenarios_data) == 1:
        axes = [axes]

    for ax, (scenario, optimum, results) in zip(axes, scenarios_data):
        for idx, traj in enumerate(results):
            col = PALETTE[idx % len(PALETTE)]
            xs = [s.epoch for s in traj.history if s.loss > 0]
            ys = [s.loss for s in traj.history if s.loss > 0]
            ax.semilogy(xs, ys, color=col, linewidth=2.1, label=traj.label)
        ax.axhline(
            optimum.min_loss, color=OLS_COLOR, linestyle="--", linewidth=1.6,
            label=f"Mínimo OLS ($L^*={optimum.min_loss:.2f}$)",
        )
        ax.set_title(scenario.name)
        ax.set_xlabel("Época $t$")
        ax.set_ylabel("MSE $L(w_t, b_t)$ (escala log)")
        ax.legend(loc="upper right", fontsize=7.8)

    fig.suptitle("Validación en Escenarios Adicionales del Catálogo SaaS", fontsize=12, fontweight="bold", y=1.02)
    fig.tight_layout()
    return _save_figure(fig, output_dir, "fig5_comparativa_escenarios")


def plot_vector_calculus_directional_analysis(
    primary_grad_w: float,
    primary_grad_b: float,
    iso_dataset: Dataset,
    iso_optimum: AnalyticalOptimum,
    iso_results: Sequence[TrajectoryResult],
    output_dir: Path,
) -> tuple[Path, Path]:
    """Figura 6: Derivada direccional D_u L(θ) y geometría de trayectorias en malla bien condicionada."""
    _configure_style()
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.6))

    # Panel A: Derivada direccional D_u L vs ángulo θ respecto a -∇L
    ax = axes[0]
    angles = np.linspace(-180.0, 180.0, 361)
    dir_derivs = [compute_directional_derivative(primary_grad_w, primary_grad_b, float(a)) for a in angles]
    ax.plot(angles, dir_derivs, color="#0284c7", linewidth=2.3, label="$D_{\\hat{u}}L(w_0, b_0) = -\\|\\nabla L\\|_2 \\cos\\theta$")
    ax.axhline(0.0, color="#334155", linewidth=1.0, linestyle="--")
    ax.axvline(0.0, color=OLS_COLOR, linewidth=1.2, linestyle=":")
    ax.fill_between(angles, dir_derivs, 0.0, where=np.array(dir_derivs) < 0, color="#10b981", alpha=0.14, label="Región de descenso ($D_{\\hat{u}}L < 0$)")
    ax.fill_between(angles, dir_derivs, 0.0, where=np.array(dir_derivs) > 0, color="#e11d48", alpha=0.12, label="Región de ascenso ($D_{\\hat{u}}L > 0$)")

    d_opt = compute_directional_derivative(primary_grad_w, primary_grad_b, 0.0)
    d_60 = compute_directional_derivative(primary_grad_w, primary_grad_b, 60.0)
    ax.scatter([0.0], [d_opt], color=OLS_COLOR, s=70, zorder=5, label=f"$\\theta=0^\\circ$ (mínimo: {d_opt:.1f})")
    ax.scatter([60.0], [d_60], color="#7c3aed", s=65, zorder=5, label=f"$\\theta=60^\\circ$ ({d_60:.1f})")
    ax.set_xlim(-180, 180)
    ax.set_title("(a) Derivada direccional $D_{\\hat{u}}L$ en $(w_0, b_0)$")
    ax.set_xlabel("Ángulo de desviación $\\theta$ respecto a $-\\nabla L$ (grados)")
    ax.set_ylabel("$D_{\\hat{u}}L(w_0, b_0)$")
    ax.legend(loc="upper center", fontsize=7.5)

    # Panel B: Curvas de nivel bien condicionadas (x ∈ [-3, 3])
    ax2 = axes[1]
    w_min, w_max, b_min, b_max = _surface_bounds_for_trajectories(
        iso_optimum, -2.0, 0.0, iso_results
    )
    grid = compute_loss_surface_and_field(iso_dataset, w_min, w_max, b_min, b_max, grid_size=60)
    levels = np.geomspace(max(float(np.min(grid.loss_matrix)), 1e-2), float(np.max(grid.loss_matrix)), 20)
    ax2.contourf(grid.w_axis, grid.b_axis, grid.loss_matrix, levels=levels, cmap="viridis", alpha=0.82)
    ax2.contour(grid.w_axis, grid.b_axis, grid.loss_matrix, levels=levels, colors="white", linewidths=0.4, alpha=0.45)

    for idx, traj in enumerate(iso_results):
        col = PALETTE[idx % len(PALETTE)]
        ax2.plot(
            [s.w for s in traj.history],
            [s.b for s in traj.history],
            color=col, linewidth=2.2, label=f"{traj.label} ($d={traj.distance_to_optimum:.3f}$)",
        )
    ax2.scatter([-2.0], [0.0], color=START_COLOR, marker="D", s=70, edgecolors="black", zorder=6)
    ax2.scatter([iso_optimum.w_opt], [iso_optimum.b_opt], color=OLS_COLOR, marker="*", s=160, edgecolors="black", zorder=7)
    ax2.set_xlim(w_min, w_max)
    ax2.set_ylim(b_min, b_max)
    ax2.set_title("(b) Descenso ortogonal vs. espiral ($+60^\\circ$) vs. coordenadas ($x \\in [-3,3]$)")
    ax2.set_xlabel("Peso $w$")
    ax2.set_ylabel("Sesgo $b$")
    ax2.legend(loc="lower right", fontsize=7.5)

    fig.suptitle("Análisis de Cálculo Vectorial: Optimalidad Local de $-\\nabla L$ y Condicionamiento", fontsize=12, fontweight="bold", y=1.02)
    fig.tight_layout()
    return _save_figure(fig, output_dir, "fig6_analisis_direccion_gradiente")
