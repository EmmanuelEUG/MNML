import React from 'react';
import { Database, Play, Plus, RefreshCw, Sliders, Trash2, } from 'lucide-react'; import type { DatasetGenerateRequest, ExperimentConfig, StrategyType, } from '../../../domain/types';

interface SidebarControlsProps {
  datasetParams: DatasetGenerateRequest;
  initialW: number;
  initialB: number;
  epochs: number;
  experiments: ExperimentConfig[];
  isGeneratingDataset: boolean;
  isTraining: boolean;
  onUpdateDatasetParams: (patch: Partial<DatasetGenerateRequest>) => void;
  onGenerateDataset: () => void;
  onUpdateInitialParams: (
    patch: Partial<{ initialW: number; initialB: number; epochs: number }>
  ) => void;
  onUpsertExperiment: (experiment: ExperimentConfig) => void;
  onRemoveExperiment: (experimentId: string) => void;
  onAddExperiment: () => void;
  onRunSimulation: () => void;
}

const STRATEGY_LABELS: Record<StrategyType, string> = {
  optimal_gradient: 'Gradiente Óptimo',
  suboptimal_angle: 'Ángulo Subóptimo (θ)',
  coordinate_descent: 'Descenso por Coordenadas',
};

export const SidebarControls: React.FC<SidebarControlsProps> = ({
  datasetParams,
  initialW,
  initialB,
  epochs,
  experiments,
  isGeneratingDataset,
  isTraining,
  onUpdateDatasetParams,
  onGenerateDataset,
  onUpdateInitialParams,
  onUpsertExperiment,
  onRemoveExperiment,
  onAddExperiment,
  onRunSimulation,
}) => {
  return (
    <aside className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      {/* Sección 1: Dataset Sintético */}
      <section className="space-y-3 border-b border-slate-800 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Database className="h-3.5 w-3.5 text-indigo-400" />
            <span>Dataset Sintético</span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            x ∈ [0, 10]
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Muestras (N: 10–500)</span>
            <input
              type="number"
              min={10}
              max={500}
              value={datasetParams.n_samples}
              onChange={(e) =>
                onUpdateDatasetParams({ n_samples: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Ruido σ (0–20)</span>
            <input
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={datasetParams.noise_std}
              onChange={(e) =>
                onUpdateDatasetParams({ noise_std: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Peso real (w)</span>
            <input
              type="number"
              min={-50}
              max={50}
              step={0.5}
              value={datasetParams.true_w}
              onChange={(e) =>
                onUpdateDatasetParams({ true_w: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Sesgo real (b)</span>
            <input
              type="number"
              min={-100}
              max={100}
              step={1}
              value={datasetParams.true_b}
              onChange={(e) =>
                onUpdateDatasetParams({ true_b: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="col-span-2 space-y-1">
            <span className="text-slate-400">Semilla (seed)</span>
            <input
              type="number"
              value={datasetParams.seed ?? ''}
              placeholder="Aleatorio si está vacío"
              onChange={(e) =>
                onUpdateDatasetParams({
                  seed:
                    e.target.value === '' ? null : Number(e.target.value),
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={isGeneratingDataset}
          onClick={onGenerateDataset}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50 transition"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isGeneratingDataset ? 'animate-spin' : ''}`}
          />
          <span>
            {isGeneratingDataset ? 'Generando...' : 'Generar Dataset + OLS'}
          </span>
        </button>
      </section>

      {/* Sección 2: Punto Inicial Común y Épocas */}
      <section className="space-y-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <Sliders className="h-3.5 w-3.5 text-indigo-400" />
          <span>Inicio Común (w₀, b₀) y Épocas</span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">w₀</span>
            <input
              type="number"
              min={-100}
              max={100}
              step={0.5}
              value={initialW}
              onChange={(e) =>
                onUpdateInitialParams({ initialW: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">b₀</span>
            <input
              type="number"
              min={-200}
              max={200}
              step={1}
              value={initialB}
              onChange={(e) =>
                onUpdateInitialParams({ initialB: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Épocas T</span>
            <input
              type="number"
              min={10}
              max={1000}
              step={10}
              value={epochs}
              onChange={(e) =>
                onUpdateInitialParams({ epochs: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Sección 3: Hasta 3 Trayectorias Concurrentes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Trayectorias ({experiments.length}/3)
          </span>
          {experiments.length < 3 && (
            <button
              type="button"
              onClick={onAddExperiment}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/25"
            >
              <Plus className="h-3 w-3" />
              Agregar
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {experiments.map((exp, idx) => (
            <div
              key={exp.id}
              className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={exp.label}
                  onChange={(e) =>
                    onUpsertExperiment({ ...exp, label: e.target.value })
                  }
                  aria-label={`Etiqueta trayectoria ${idx + 1}`}
                  className="w-full rounded border border-slate-800 bg-slate-900 px-2 py-1 text-xs font-medium text-white focus:border-indigo-500 focus:outline-none"
                />
                {experiments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveExperiment(exp.id)}
                    aria-label={`Eliminar trayectoria ${exp.label}`}
                    className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                value={exp.strategy}
                onChange={(e) => {
                  const nextStrategy = e.target.value as StrategyType;
                  onUpsertExperiment({
                    ...exp,
                    strategy: nextStrategy,
                    angle_deviation_deg:
                      nextStrategy === 'suboptimal_angle'
                        ? exp.angle_deviation_deg && exp.angle_deviation_deg !== 0
                          ? exp.angle_deviation_deg
                          : 45
                        : 0,
                  });
                }}
                className="w-full rounded border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              >
                {(Object.keys(STRATEGY_LABELS) as StrategyType[]).map((key) => (
                  <option key={key} value={key}>
                    {STRATEGY_LABELS[key]}
                  </option>
                ))}
              </select>

              <div
                className={`grid gap-2 ${
                  exp.strategy === 'suboptimal_angle'
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">
                    LR α (0.0001–5)
                  </span>
                  <input
                    type="number"
                    min={0.0001}
                    max={5}
                    step={0.001}
                    value={exp.learning_rate}
                    onChange={(e) =>
                      onUpsertExperiment({
                        ...exp,
                        learning_rate: Number(e.target.value),
                      })
                    }
                    className="w-full rounded border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-white focus:border-indigo-500 focus:outline-none"
                  />
                </label>

                {exp.strategy === 'suboptimal_angle' && (
                  <label className="space-y-1">
                    <span className="text-[11px] text-slate-400">
                      θ (-85°..85°)
                    </span>
                    <input
                      type="number"
                      min={-85}
                      max={85}
                      step={5}
                      value={exp.angle_deviation_deg ?? 45}
                      onChange={(e) =>
                        onUpsertExperiment({
                          ...exp,
                          angle_deviation_deg: Number(e.target.value),
                        })
                      }
                      className="w-full rounded border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={isTraining}
          onClick={onRunSimulation}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 disabled:opacity-50 transition"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>{isTraining ? 'Simulando...' : 'Simular Trayectorias'}</span>
        </button>
      </section>
    </aside>
  );
};