import React, { useMemo, useState } from 'react';
import Plot from 'react-plotly.js';
import type { Data, Layout } from 'plotly.js';
import type {
  AnalyticalOptimum,
  TrajectoryResult,
} from '../../../domain/types';
import { isFiniteNumber } from '../../../shared/utils/mathGuards';
import { getTrajectoryColor } from '../../../shared/constants/colors';

interface LossCurvePlotProps {
  results: TrajectoryResult[];
  optimum: AnalyticalOptimum | null;
  currentEpoch: number;
  isLoading?: boolean;
}

export const LossCurvePlot: React.FC<LossCurvePlotProps> = ({
  results,
  optimum,
  currentEpoch,
  isLoading = false,
}) => {
  const [useLogScale, setUseLogScale] = useState<boolean>(true);

  const maxEpoch = useMemo(() => {
    let maxVal = 0;
    for (const traj of results) {
      const last = traj.history[traj.history.length - 1]?.epoch ?? 0;
      if (last > maxVal) maxVal = last;
    }
    return maxVal;
  }, [results]);

  const traces: Data[] = useMemo(() => {
    const list: Data[] = [];
    if (results.length === 0) return list;

    results.forEach((traj, idx) => {
      const color = getTrajectoryColor(idx);
      const validHistory = traj.history.filter(
        (snap) =>
          isFiniteNumber(snap.loss) && (useLogScale ? snap.loss > 0 : snap.loss >= 0)
      );

      if (validHistory.length === 0) return;

      // Referencia tenue completa para mantener contexto visual del experimento
      list.push({
        type: 'scatter',
        mode: 'lines',
        name: `${traj.label} (referencia)`,
        showlegend: false,
        x: validHistory.map((s) => s.epoch),
        y: validHistory.map((s) => s.loss),
        line: { color, width: 1.2, dash: 'dot' },
        opacity: 0.28,
        hoverinfo: 'skip',
      });

      // Curva progresiva sincronizada hasta currentEpoch
      const progressHistory = validHistory.filter(
        (snap) => snap.epoch <= currentEpoch
      );
      if (progressHistory.length === 0) return;

      list.push({
        type: 'scatter',
        mode: 'lines',
        name: traj.label,
        x: progressHistory.map((s) => s.epoch),
        y: progressHistory.map((s) => s.loss),
        line: { color, width: 2.5 },
      });

      const activePoint = progressHistory[progressHistory.length - 1];
      if (activePoint) {
        list.push({
          type: 'scatter',
          mode: 'markers',
          name: `${traj.label} (t=${activePoint.epoch})`,
          showlegend: false,
          x: [activePoint.epoch],
          y: [activePoint.loss],
          marker: {
            color,
            size: 9,
            line: { color: '#ffffff', width: 1.5 },
          },
        });
      }
    });

    if (
      optimum &&
      isFiniteNumber(optimum.min_loss) &&
      (useLogScale ? optimum.min_loss > 0 : optimum.min_loss >= 0)
    ) {
      list.push({
        type: 'scatter',
        mode: 'lines',
        name: `Cota mínima OLS (${optimum.min_loss.toFixed(3)})`,
        x: [0, Math.max(1, maxEpoch)],
        y: [optimum.min_loss, optimum.min_loss],
        line: { color: '#10b981', width: 1.8, dash: 'dot' },
      });
    }

    return list;
  }, [results, optimum, currentEpoch, useLogScale, maxEpoch]);

  const layout: Partial<Layout> = useMemo(
    () => ({
      autosize: true,
      height: 280,
      margin: { l: 60, r: 20, t: 36, b: 46 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(15,23,42,0.55)',
      font: { color: '#cbd5e1', size: 11 },
      title: {
        text: 'Curva de Pérdida MSE por Época · L(w(t), b(t))',
        font: { size: 13, color: '#f8fafc' },
      },
      xaxis: {
        title: { text: 'Época (t)' },
        range: [0, Math.max(1, maxEpoch)],
        gridcolor: '#1e293b',
      },
      yaxis: {
        title: { text: useLogScale ? 'MSE (escala log)' : 'MSE' },
        type: useLogScale ? 'log' : 'linear',
        gridcolor: '#1e293b',
      },
      shapes: [
        {
          type: 'line',
          x0: currentEpoch,
          x1: currentEpoch,
          y0: 0,
          y1: 1,
          xref: 'x',
          yref: 'paper',
          line: {
            color: '#94a3b8',
            width: 1.5,
            dash: 'dash',
          },
        },
      ],
      legend: {
        orientation: 'h',
        y: -0.25,
        font: { size: 10 },
      },
    }),
    [currentEpoch, useLogScale, maxEpoch]
  );

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
      <div className="mb-1 flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setUseLogScale(true)}
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            useLogScale
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Escala Log
        </button>
        <button
          type="button"
          onClick={() => setUseLogScale(false)}
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            !useLogScale
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Escala Lineal
        </button>
      </div>

      {results.length === 0 ? (
        <div className="flex h-[280px] items-center justify-center text-xs text-slate-400">
          {isLoading
            ? 'Entrenando trayectorias en la API...'
            : 'Sin resultados de simulación disponibles.'}
        </div>
      ) : (
        <Plot
          data={traces}
          layout={layout}
          useResizeHandler
          style={{ width: '100%', height: '280px' }}
          config={{ displayModeBar: false, responsive: true }}
        />
      )}
    </div>
  );
};
