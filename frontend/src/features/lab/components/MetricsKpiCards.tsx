import React from 'react';
import { Compass, Gauge, Sigma, Target } from 'lucide-react';
import type {
  ActiveSnapshotAtEpoch,
  AnalyticalOptimum,
  TrajectoryResult,
} from '../../../domain/types';
import { formatMetric, isFiniteNumber } from '../../../shared/utils/mathGuards';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { getTrajectoryColor } from '../../../shared/constants/colors';

interface MetricsKpiCardsProps {
  optimum: AnalyticalOptimum | null;
  currentEpoch: number;
  maxEpoch: number;
  results: TrajectoryResult[];
  activeSnapshots: ActiveSnapshotAtEpoch[];
  isLoading?: boolean;
}

export const MetricsKpiCards: React.FC<MetricsKpiCardsProps> = ({
  optimum,
  currentEpoch,
  maxEpoch,
  results,
  activeSnapshots,
  isLoading = false,
}) => {
  const divergedCount = results.filter((r) => r.status === 'diverged').length;

  return (
    <div className="space-y-3">
      {/* Fila superior de KPIs globales */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Óptimo Analítico (OLS)</span>
            <Target className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-sm font-semibold text-white">
            w* = {optimum ? formatMetric(optimum.w_opt, 4) : isLoading ? '...' : '—'}
          </div>
          <div className="font-mono text-xs text-slate-400">
            b* = {optimum ? formatMetric(optimum.b_opt, 4) : isLoading ? '...' : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pérdida Mínima L(w*, b*)</span>
            <Sigma className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-1.5 font-mono text-sm font-semibold text-white">
            {optimum ? formatMetric(optimum.min_loss, 4) : isLoading ? '...' : '—'}
          </div>
          <div className="text-xs text-slate-400">Mínimo cuadrático medio</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Época Activa</span>
            <Gauge className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1.5 font-mono text-sm font-semibold text-white">
            t = {currentEpoch}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {maxEpoch}
            </span>
          </div>
          <div className="text-xs text-slate-400">
            {results.length} trayectoria(s) activa(s)
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Alertas de Estabilidad</span>
            <Compass className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 font-mono text-sm font-semibold text-white">
            {results.length === 0
              ? isLoading
                ? 'Calculando...'
                : 'Sin datos'
              : divergedCount > 0
                ? `${divergedCount} divergente(s)`
                : 'Estable'}
          </div>
          <div className="text-xs text-slate-400">
            Corte automático en L &gt; 1e9 o NaN/Inf
          </div>
        </div>
      </div>

      {/* Tarjetas por trayectoria en la época activa t */}
      {activeSnapshots.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {activeSnapshots.map((item, idx) => {
            const matchingResult = results.find(
              (r) => r.experiment_id === item.experimentId
            );
            const swatchColor = getTrajectoryColor(idx);
            const liveDistance =
              optimum &&
              isFiniteNumber(item.snapshot.w) &&
              isFiniteNumber(item.snapshot.b)
                ? Math.hypot(
                    item.snapshot.w - optimum.w_opt,
                    item.snapshot.b - optimum.b_opt
                  )
                : matchingResult?.distance_to_optimum;

            return (
              <div
                key={item.experimentId}
                className={`rounded-xl border p-3.5 transition ${
                  item.isDivergedAtOrBeforeEpoch
                    ? 'border-rose-500/40 bg-rose-950/25'
                    : 'border-slate-800 bg-slate-900/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: swatchColor }}
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-semibold text-white">
                      {item.label}
                    </h3>
                  </div>
                  <StatusBadge
                    status={item.status}
                    divergenceEpoch={item.divergenceEpoch}
                    convergenceEpoch={matchingResult?.convergence_epoch}
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      w(t)
                    </span>
                    <span className="text-slate-100">
                      {formatMetric(item.snapshot.w, 4)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      b(t)
                    </span>
                    <span className="text-slate-100">
                      {formatMetric(item.snapshot.b, 4)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      MSE L(w, b)
                    </span>
                    <span className="text-slate-100">
                      {formatMetric(item.snapshot.loss, 4)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      ||∇L||
                    </span>
                    <span className="text-slate-100">
                      {formatMetric(item.snapshot.grad_norm, 4)}
                    </span>
                  </div>
                  <div className="col-span-2 border-t border-slate-800/80 pt-1.5 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      Dist. al óptimo ||θ(t) - θ*||
                    </span>
                    <span className="text-slate-100">
                      {formatMetric(liveDistance, 4)}
                    </span>
                  </div>
                </div>

                {item.isDivergedAtOrBeforeEpoch && (
                  <p className="mt-2 text-[11px] font-medium text-rose-300">
                    Divergencia detectada en época{' '}
                    {item.divergenceEpoch ?? item.snapshot.epoch}. Se detuvo el
                    avance de esta trayectoria.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
