"""Script principal de MNML (Mono Neuronal Machine Learning).

Ejecuta el motor matemático de cálculo vectorial sobre los 3 escenarios SaaS
calibrados más el benchmark centrado, imprime el reporte numérico en consola,
exporta todas las figuras científicas (PNG 300 DPI + PDF vectorial) en
`latex/figuras/` y genera `latex/resultados_generados.tex` para que el
documento LaTeX no contenga ningún valor hardcodeado.

Uso:
    python main.py
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from calculo_vectorial import (
    AnalyticalOptimum,
    HessianAnalysis,
    ScenarioSpec,
    TrainingStatus,
    TrajectoryResult,
    compute_centered_isotropic_benchmark,
    compute_directional_derivative,
    compute_hessian_analysis,
    generate_dataset,
    get_calibrated_scenarios,
    run_gradient_descent,
)
from graficas import (
    plot_additional_scenarios,
    plot_contour_and_gradient_field,
    plot_convergence_curves,
    plot_loss_surface_3d,
    plot_regression_fit,
    plot_vector_calculus_directional_analysis,
)

LATEX_DIR = Path(__file__).resolve().parent / "latex"
FIGURES_DIR = LATEX_DIR / "figuras"
GENERATED_MACROS_FILE = LATEX_DIR / "resultados_generados.tex"


def _status_es(status: TrainingStatus) -> str:
    if status is TrainingStatus.CONVERGED:
        return "Convergió"
    if status is TrainingStatus.DIVERGED:
        return "Divergió"
    return "Máx. épocas"


def _fmt_loss(value: float) -> str:
    if abs(value) >= 1e5:
        exp = int(f"{value:.2e}".split("e")[1])
        mant = value / (10 ** exp)
        return rf"${mant:.2f} \times 10^{{{exp}}}$"
    return f"{value:.4f}"


def _write_latex_macros(
    primary_opt: AnalyticalOptimum,
    primary_hess: HessianAnalysis,
    primary_results: Sequence[TrajectoryResult],
    ram_opt: AnalyticalOptimum,
    ram_hess: HessianAnalysis,
    ram_results: Sequence[TrajectoryResult],
    cpu_opt: AnalyticalOptimum,
    cpu_hess: HessianAnalysis,
    cpu_results: Sequence[TrajectoryResult],
    iso_opt: AnalyticalOptimum,
    iso_hess: HessianAnalysis,
    iso_results: Sequence[TrajectoryResult],
) -> Path:
    """Exporta todas las métricas calculadas como macros LaTeX (cero valores hardcodeados)."""
    s0 = primary_results[0].history[0]
    d_opt_0 = compute_directional_derivative(s0.grad_w, s0.grad_b, 0.0)
    d_60_0 = compute_directional_derivative(s0.grad_w, s0.grad_b, 60.0)

    def _traj_rows(results: Sequence[TrajectoryResult]) -> str:
        rows = []
        for r in results:
            lbl = (
                r.label.replace("α", r"$\alpha$")
                .replace("∇", r"$\nabla$")
                .replace("°", r"$^\circ$")
                .replace("(-$\\nabla$L", r"($-\nabla L$")
            )
            ep_info = (
                f"{r.divergence_epoch}"
                if r.divergence_epoch is not None
                else (
                    f"{r.convergence_epoch}"
                    if r.convergence_epoch is not None
                    else f"{r.final.epoch}"
                )
            )
            rows.append(
                f"  {lbl} & {_status_es(r.status)} & {ep_info} & "
                f"{r.final.w:.4f} & {r.final.b:.4f} & {_fmt_loss(r.final.loss)} & "
                f"{r.distance_to_optimum:.4f} \\\\"
            )
        return "\n".join(rows)

    content = "\n".join(
        [
            "% Archivo generado automáticamente por main.py — NO EDITAR A MANO.",
            f"\\newcommand{{\\PrimWOpt}}{{{primary_opt.w_opt:.4f}}}",
            f"\\newcommand{{\\PrimBOpt}}{{{primary_opt.b_opt:.4f}}}",
            f"\\newcommand{{\\PrimMinLoss}}{{{primary_opt.min_loss:.4f}}}",
            f"\\newcommand{{\\PrimInitLoss}}{{{s0.loss:.2f}}}",
            f"\\newcommand{{\\PrimInitGradW}}{{{s0.grad_w:.2f}}}",
            f"\\newcommand{{\\PrimInitGradB}}{{{s0.grad_b:.2f}}}",
            f"\\newcommand{{\\PrimInitGradNorm}}{{{s0.grad_norm:.2f}}}",
            f"\\newcommand{{\\PrimDirDerivOpt}}{{{d_opt_0:.2f}}}",
            f"\\newcommand{{\\PrimDirDerivSixty}}{{{d_60_0:.2f}}}",
            f"\\newcommand{{\\PrimHww}}{{{primary_hess.h_ww:.2f}}}",
            f"\\newcommand{{\\PrimHwb}}{{{primary_hess.h_wb:.2f}}}",
            f"\\newcommand{{\\PrimHbb}}{{{primary_hess.h_bb:.2f}}}",
            f"\\newcommand{{\\PrimDetH}}{{{primary_hess.determinant:.2f}}}",
            f"\\newcommand{{\\PrimLamMin}}{{{primary_hess.lambda_min:.4f}}}",
            f"\\newcommand{{\\PrimLamMax}}{{{primary_hess.lambda_max:.4f}}}",
            f"\\newcommand{{\\PrimKappa}}{{{primary_hess.condition_number:.2f}}}",
            f"\\newcommand{{\\PrimAlphaCrit}}{{{primary_hess.critical_learning_rate:.4f}}}",
            f"\\newcommand{{\\PrimDivEpoch}}{{{primary_results[1].divergence_epoch}}}",
            f"\\newcommand{{\\RamWOpt}}{{{ram_opt.w_opt:.4f}}}",
            f"\\newcommand{{\\RamBOpt}}{{{ram_opt.b_opt:.4f}}}",
            f"\\newcommand{{\\RamMinLoss}}{{{ram_opt.min_loss:.4f}}}",
            f"\\newcommand{{\\RamAlphaCrit}}{{{ram_hess.critical_learning_rate:.4f}}}",
            f"\\newcommand{{\\CpuWOpt}}{{{cpu_opt.w_opt:.4f}}}",
            f"\\newcommand{{\\CpuBOpt}}{{{cpu_opt.b_opt:.4f}}}",
            f"\\newcommand{{\\CpuMinLoss}}{{{cpu_opt.min_loss:.4f}}}",
            f"\\newcommand{{\\CpuAlphaCrit}}{{{cpu_hess.critical_learning_rate:.4f}}}",
            f"\\newcommand{{\\IsoWOpt}}{{{iso_opt.w_opt:.4f}}}",
            f"\\newcommand{{\\IsoBOpt}}{{{iso_opt.b_opt:.4f}}}",
            f"\\newcommand{{\\IsoMinLoss}}{{{iso_opt.min_loss:.4f}}}",
            f"\\newcommand{{\\IsoLamMin}}{{{iso_hess.lambda_min:.4f}}}",
            f"\\newcommand{{\\IsoLamMax}}{{{iso_hess.lambda_max:.4f}}}",
            f"\\newcommand{{\\IsoKappa}}{{{iso_hess.condition_number:.2f}}}",
            f"\\newcommand{{\\IsoAlphaCrit}}{{{iso_hess.critical_learning_rate:.4f}}}",
            f"\\newcommand{{\\IsoOptEpoch}}{{{iso_results[0].convergence_epoch or iso_results[0].final.epoch}}}",
            f"\\newcommand{{\\IsoOptDist}}{{{iso_results[0].distance_to_optimum:.4f}}}",
            f"\\newcommand{{\\IsoSubDist}}{{{iso_results[1].distance_to_optimum:.4f}}}",
            f"\\newcommand{{\\IsoCoordDist}}{{{iso_results[2].distance_to_optimum:.4f}}}",
            "\\newcommand{\\TablaPrimariaRows}{%",
            _traj_rows(primary_results),
            "}",
            "\\newcommand{\\TablaRamRows}{%",
            _traj_rows(ram_results),
            "}",
            "\\newcommand{\\TablaCpuRows}{%",
            _traj_rows(cpu_results),
            "}",
            "\\newcommand{\\TablaIsoRows}{%",
            _traj_rows(iso_results),
            "}",
            "",
        ]
    )
    GENERATED_MACROS_FILE.parent.mkdir(parents=True, exist_ok=True)
    GENERATED_MACROS_FILE.write_text(content, encoding="utf-8")
    return GENERATED_MACROS_FILE


def run_all() -> None:
    scenarios = get_calibrated_scenarios()
    all_runs: list[tuple[ScenarioSpec, AnalyticalOptimum, HessianAnalysis, tuple[TrajectoryResult, ...]]] = []

    print("=" * 78)
    print("MNML (Mono Neuronal Machine Learning) — Ejecución de Cálculo Vectorial")
    print("=" * 78)

    for scenario in scenarios:
        dataset, optimum = generate_dataset(scenario.dataset_config)
        hessian = compute_hessian_analysis(dataset)
        results = tuple(
            run_gradient_descent(
                dataset,
                optimum,
                scenario.initial_w,
                scenario.initial_b,
                scenario.epochs,
                exp,
            )
            for exp in scenario.experiments
        )
        all_runs.append((scenario, optimum, hessian, results))

        print(f"\n[{scenario.id}] {scenario.name}")
        print(
            f"  Óptimo OLS: w*={optimum.w_opt:.4f}, b*={optimum.b_opt:.4f}, "
            f"L*={optimum.min_loss:.4f}"
        )
        print(
            f"  Hessiano H: det={hessian.determinant:.2f} (>0 convexo), "
            f"λ_min={hessian.lambda_min:.4f}, λ_max={hessian.lambda_max:.4f}, "
            f"κ={hessian.condition_number:.2f}, α_crítico={hessian.critical_learning_rate:.4f}"
        )
        for r in results:
            print(
                f"  - {r.label:<28} | {r.status.value:<18} | época={r.final.epoch:>3} | "
                f"w={r.final.w:>9.4f} | b={r.final.b:>9.4f} | "
                f"L={r.final.loss:>12.4f} | dist={r.distance_to_optimum:.4f}"
            )

        if scenario.id == "server_latency":
            primary_dataset = dataset

    # Escenario centrado bien condicionado x ∈ [-3, 3]
    iso_dataset, iso_opt, iso_hess, iso_results = compute_centered_isotropic_benchmark()
    print("\n[centered_benchmark] Escenario Centrado Bien Condicionado (x ∈ [-3, 3])")
    print(
        f"  Óptimo OLS: w*={iso_opt.w_opt:.4f}, b*={iso_opt.b_opt:.4f}, L*={iso_opt.min_loss:.4f} | "
        f"κ={iso_hess.condition_number:.2f}, α_crítico={iso_hess.critical_learning_rate:.4f}"
    )
    for r in iso_results:
        print(
            f"  - {r.label:<28} | {r.status.value:<18} | época={r.final.epoch:>3} | "
            f"L={r.final.loss:>10.4f} | dist={r.distance_to_optimum:.4f}"
        )

    # Exportar figuras científicas (PNG 300 DPI + PDF vectorial)
    primary_sc, primary_opt, primary_hess, primary_res = all_runs[0]
    ram_sc, ram_opt, ram_hess, ram_res = all_runs[1]
    cpu_sc, cpu_opt, cpu_hess, cpu_res = all_runs[2]

    generated_files: list[Path] = []
    for pair in [
        plot_regression_fit(primary_sc, primary_dataset, primary_opt, primary_res, FIGURES_DIR),
    ]:
        generated_files.extend(pair)

    surface_grid, fig2_paths = plot_contour_and_gradient_field(
        primary_sc, primary_dataset, primary_opt, primary_res, FIGURES_DIR
    )
    generated_files.extend(fig2_paths)
    generated_files.extend(
        plot_loss_surface_3d(primary_sc, surface_grid, primary_opt, primary_res, FIGURES_DIR)
    )
    generated_files.extend(
        plot_convergence_curves(primary_sc, primary_opt, primary_res, FIGURES_DIR)
    )
    generated_files.extend(
        plot_additional_scenarios(
            [(ram_sc, ram_opt, ram_res), (cpu_sc, cpu_opt, cpu_res)],
            FIGURES_DIR,
        )
    )
    s0 = primary_res[0].history[0]
    generated_files.extend(
        plot_vector_calculus_directional_analysis(
            s0.grad_w, s0.grad_b, iso_dataset, iso_opt, iso_results, FIGURES_DIR
        )
    )

    macros_path = _write_latex_macros(
        primary_opt, primary_hess, primary_res,
        ram_opt, ram_hess, ram_res,
        cpu_opt, cpu_hess, cpu_res,
        iso_opt, iso_hess, iso_results,
    )

    print("\n" + "-" * 78)
    print(f"Figuras exportadas en {FIGURES_DIR}: {len(generated_files)} archivos (PNG + PDF)")
    for f in generated_files:
        print(f"  ✓ {f.name}")
    print(f"Macros LaTeX generadas en {macros_path}")
    print("-" * 78)


if __name__ == "__main__":
    run_all()
