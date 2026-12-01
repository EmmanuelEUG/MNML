import React, { useMemo } from 'react';
import Plot from 'react-plotly.js';
import type { Data, Layout } from 'plotly.js';
import type {
  AnalyticalOptimum,
  LandscapeViewMode,
  LossSurfaceResponse,
  TrajectoryResult,
} from '../../../domain/types';
import { isFiniteNumber } from '../../../shared/utils/mathGuards';

interface LossLandscapePlotProps {
  lossSurface: LossSurfaceResponse | null;
  results: TrajectoryResult[];
  optimum: AnalyticalOptimum | null;
  initialW: number;
  initialB: number;
  currentEpoch: number;
  viewMode: LandscapeViewMode;
  onChangeViewMode: (mode: LandscapeViewMode) => void;
}

const TRAJECTORY_COLORS = ['#38bdf8', '#f43f5e', '#a855f7'];

export const LossLandscapePlot: React.FC<LossLandscapePlotProps> = ({
  lossSurface,
  results,
  optimum,
  initialW,
  initialB,
  currentEpoch,
  viewMode,
  onChangeViewMode,
}) => {
  const traces: Data[] = useMemo(() => {
    const list: Data[] = [];
    if (!lossSurface) return list;

    const { w_axis, b_axis, loss_matrix } = lossSurface;

    // 1. Superficie 3D o Contorno 2D
    if (viewMode === 'surface3d') {
      list.push({
        type: 'surface',
        name: 'L(w, b)',
        x: w_axis,
        y: b_axis,
        z: loss_matrix,
        colorscale: 'Viridis',
        opacity: 0.85,
        showscale: false,
      });
    } else {
      list.push({
        type: 'contour',
        name: 'L(w, b)',
        x: w_axis,
        y: b_axis,
        z: loss_matrix,
        colorscale: 'Viridis',
        contours: {
          coloring: 'heatmap',
          showlabels: false,
        },
        colorbar: {
          title: { text: 'MSE', side: 'right' },
          thickness: 12,
        },
      });
    }

    // 2. Punto inicial común (w0, b0)
    if (isFiniteNumber(initialW) && isFiniteNumber(initialB)) {
      if (viewMode === 'surface3d') {
        const initLoss = results[0]?.history[0]?.loss ?? lossSurface.max_loss_in_grid;
        list.push({
          type: 'scatter3d',
          mode: 'markers',
          name: 'Inicio (w₀, b₀)',
          x: [initialW],
          y: [initialB],
          z: [initLoss],
          marker: { color: '#facc15', size: 6, symbol: 'diamond' },
        });
      } else {
        list.push({
          type: 'scatter',
          mode: 'markers',
          name: 'Inicio (w₀, b₀)',
          x: [initialW],
          y: [initialB],
          marker: {
            color: '#facc15',
            size: 10,
            symbol: 'diamond',
            line: { color: '#0f172a', width: 1.5 },
          },
        });
      }
    }

    // 3. Óptimo analítico (w*, b*)
    if (
      optimum &&
      isFiniteNumber(optimum.w_opt) &&
      isFiniteNumber(optimum.b_opt)
    ) {
      if (viewMode === 'surface3d') {
        list.push({
          type: 'scatter3d',
          mode: 'markers',
          name: 'Óptimo (w*, b*)',
          x: [optimum.w_opt],
          y: [optimum.b_opt],
          z: [optimum.min_loss],
          marker: { color: '#10b981', size: 7, symbol: 'cross' },
        });
      } else {
        list.push({
          type: 'scatter',
          mode: 'markers',
          name: 'Óptimo (w*, b*)',
          x: [optimum.w_opt],
          y: [optimum.b_opt],
          marker: {
            color: '#10b981',
            size: 12,
            symbol: 'star',
            line: { color: '#0f172a', width: 1.5 },
          },
        });
      }
    }

    // 4. Trayectorias animadas hasta currentEpoch (filtrando pasos divergidos extremos)
    results.forEach((traj, idx) => {
      const color = TRAJECTORY_COLORS[idx % TRAJECTORY_COLORS.length];
      const maxIdx = Math.min(currentEpoch, Math.max(0, traj.history.length - 1));
      const slice = traj.history
        .slice(0, maxIdx + 1)
        .filter(
          (snap) =>
            isFiniteNumber(snap.w) &&
            isFiniteNumber(snap.b) &&
            isFiniteNumber(snap.loss) &&
            snap.loss <= 1e7
        );

      if (slice.length === 0) return;

      const lastSnap = slice[slice.length - 1];

      if (viewMode === 'surface3d') {
        list.push({
          type: 'scatter3d',
          mode: 'lines+markers',
          name: traj.label,
          x: slice.map((s) => s.w),
          y: slice.map((s) => s.b),
          z: slice.map((s) => s.loss),
          line: { color, width: 5 },
          marker: { color, size: 3 },
        });
      } else {
        list.push({
          type: 'scatter',
          mode: 'lines',
          name: traj.label,
          x: slice.map((s) => s.w),
          y: slice.map((s) => s.b),
          line: { color, width: 2.5 },
        });

        list.push({
          type: 'scatter',
          mode: 'markers',
          name: `${traj.label} (actual)`,
          showlegend: false,
          x: [lastSnap.w],
          y: [lastSnap.b],
          marker: {
            color,
            size: 9,
            line: { color: '#ffffff', width: 1.5 },
          },
        });
      }
    });

    return list;
  }, [lossSurface, results, optimum, initialW, initialB, currentEpoch, viewMode]);

  const layout: Partial<Layout> = useMemo(
    () => ({
      autosize: true,
      height: 360,
      margin:
        viewMode === 'surface3d'
          ? { l: 10, r: 10, t: 36, b: 10 }
          : { l: 56, r: 20, t: 36, b: 48 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(15,23,42,0.55)',
      font: { color: '#cbd5e1', size: 11 },
      title: {
        text:
          viewMode === 'surface3d'
            ? 'Superficie de Pérdida 3D · L(w, b)'
            : 'Mapa de Contorno · Trayectorias en (w, b)',
        font: { size: 13, color: '#f8fafc' },
      },
      xaxis: {
        title: { text: 'Peso (w)' },
        gridcolor: '#1e293b',
      },
      yaxis: {
        title: { text: 'Sesgo (b)' },
        gridcolor: '#1e293b',
      },
      scene: {
        xaxis: { title: { text: 'w' }, color: '#cbd5e1' },
        yaxis: { title: { text: 'b' }, color: '#cbd5e1' },
        zaxis: { title: { text: 'L(w, b)' }, color: '#cbd5e1' },
      },
      legend: {
        orientation: 'h',
        y: -0.22,
        font: { size: 10 },
      },
    }),
    [viewMode]
  );

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
      <div className="mb-1 flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => onChangeViewMode('contour')}
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            viewMode === 'contour'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Contorno 2D
        </button>
        <button
          type="button"
          onClick={() => onChangeViewMode('surface3d')}
          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
            viewMode === 'surface3d'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Superficie 3D
        </button>
      </div>

      <Plot
        data={traces}
        layout={layout}
        useResizeHandler
        style={{ width: '100%', height: '360px' }}
        config={{ displayModeBar: false, responsive: true }}
      />
    </div>
  );
};