import React, { useMemo } from 'react';
import Plot from 'react-plotly.js';
import type { Data, Layout } from 'plotly.js';
import type {
  ActiveAxisLabels,
  ActiveSnapshotAtEpoch,
  AnalyticalOptimum,
  DataPoint,
} from '../../../domain/types';
import { isFiniteNumber } from '../../../shared/utils/mathGuards';
import { getTrajectoryColor } from '../../../shared/constants/colors';

interface RegressionPlot2DProps {
  points: DataPoint[];
  optimum: AnalyticalOptimum | null;
  activeSnapshots: ActiveSnapshotAtEpoch[];
  axisLabels: ActiveAxisLabels;
  currentEpoch: number;
  isLoading?: boolean;
}

export const RegressionPlot2D: React.FC<RegressionPlot2DProps> = ({
  points,
  optimum,
  activeSnapshots,
  axisLabels,
  currentEpoch,
  isLoading = false,
}) => {
  const { xMin, xMax, yMin, yMax } = useMemo(() => {
    if (points.length === 0) {
      return { xMin: 0, xMax: 10, yMin: 0, yMax: 50 };
    }
    let minX = points[0].x;
    let maxX = points[0].x;
    let minY = points[0].y;
    let maxY = points[0].y;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const padX = Math.max((maxX - minX) * 0.05, 0.2);
    const padY = Math.max((maxY - minY) * 0.35, 2.0);
    return {
      xMin: minX - padX,
      xMax: maxX + padX,
      yMin: minY - padY,
      yMax: maxY + padY,
    };
  }, [points]);

  const traces: Data[] = useMemo(() => {
    const list: Data[] = [];
    if (points.length === 0) return list;

    // 1. Puntos del dataset
    list.push({
      type: 'scatter',
      mode: 'markers',
      name: 'Datos observados',
      x: points.map((p) => p.x),
      y: points.map((p) => p.y),
      marker: {
        color: '#94a3b8',
        size: 7,
        opacity: 0.78,
        line: { color: '#0f172a', width: 1 },
      },
    });

    // 2. Recta óptima analítica (OLS)
    if (
      optimum &&
      isFiniteNumber(optimum.w_opt) &&
      isFiniteNumber(optimum.b_opt)
    ) {
      list.push({
        type: 'scatter',
        mode: 'lines',
        name: `Óptimo OLS (w*=${optimum.w_opt.toFixed(2)}, b*=${optimum.b_opt.toFixed(2)})`,
        x: [xMin, xMax],
        y: [
          optimum.w_opt * xMin + optimum.b_opt,
          optimum.w_opt * xMax + optimum.b_opt,
        ],
        line: {
          color: '#10b981',
          width: 2.5,
          dash: 'dash',
        },
      });
    }

    // 3. Recta de cada trayectoria en época t
    activeSnapshots.forEach((item, idx) => {
      const color = getTrajectoryColor(idx);
      const { w, b } = item.snapshot;
      const isDrawable =
        item.isFiniteValues &&
        !item.isDivergedAtOrBeforeEpoch &&
        Math.abs(w) < 1e5 &&
        Math.abs(b) < 1e5;

      if (!isDrawable) return;

      list.push({
        type: 'scatter',
        mode: 'lines',
        name: `${item.label} (t=${item.epochIndexUsed})`,
        x: [xMin, xMax],
        y: [w * xMin + b, w * xMax + b],
        line: {
          color,
          width: 3,
        },
      });
    });

    return list;
  }, [points, optimum, activeSnapshots, xMin, xMax]);

  const layout: Partial<Layout> = useMemo(
    () => ({
      autosize: true,
      height: 360,
      margin: { l: 56, r: 20, t: 36, b: 48 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(15,23,42,0.55)',
      font: { color: '#cbd5e1', size: 11 },
      title: {
        text: `Ajuste Lineal ŷ = w·x + b (Época t = ${currentEpoch})`,
        font: { size: 13, color: '#f8fafc' },
      },
      xaxis: {
        title: {
          text: `${axisLabels.xLabel}${axisLabels.xUnit ? ` (${axisLabels.xUnit})` : ''}`,
        },
        range: [xMin, xMax],
        gridcolor: '#1e293b',
        zerolinecolor: '#334155',
      },
      yaxis: {
        title: {
          text: `${axisLabels.yLabel}${axisLabels.yUnit ? ` (${axisLabels.yUnit})` : ''}`,
        },
        range: [yMin, yMax],
        gridcolor: '#1e293b',
        zerolinecolor: '#334155',
      },
      legend: {
        orientation: 'h',
        y: -0.22,
        font: { size: 10 },
      },
    }),
    [axisLabels, currentEpoch, xMin, xMax, yMin, yMax]
  );

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
      {points.length === 0 ? (
        <div className="flex h-[360px] items-center justify-center text-xs text-slate-400">
          {isLoading
            ? 'Generando dataset y solución OLS desde la API...'
            : 'Sin datos disponibles. Conecta con la API para cargar el escenario.'}
        </div>
      ) : (
        <Plot
          data={traces}
          layout={layout}
          useResizeHandler
          style={{ width: '100%', height: '360px' }}
          config={{ displayModeBar: false, responsive: true }}
        />
      )}
    </div>
  );
};
