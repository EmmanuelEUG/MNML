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
import { getTrajectoryColor } from '../../../shared/constants/colors';

interface LossLandscapePlotProps {
  lossSurface: LossSurfaceResponse | null;
  results: TrajectoryResult[];
  optimum: AnalyticalOptimum | null;
  currentEpoch: number;
  viewMode: LandscapeViewMode;
  onChangeViewMode: (mode: LandscapeViewMode) => void;
  isLoading?: boolean;
}

export const LossLandscapePlot: React.FC<LossLandscapePlotProps> = ({
  lossSurface,
  results,
  optimum,
  currentEpoch,
  viewMode,
  onChangeViewMode,
  isLoading = false,
}) => {
  const gridBounds = useMemo(() => {
    if (!lossSurface || lossSurface.w_axis.length === 0 || lossSurface.b_axis.length === 0) {
      return null;
    }
    const wMin = lossSurface.w_axis[0];
    const wMax = lossSurface.w_axis[lossSurface.w_axis.length - 1];
    const bMin = lossSurface.b_axis[0];
    const bMax = lossSurface.b_axis[lossSurface.b_axis.length - 1];
    return { wMin, wMax, bMin, bMax };
  }, [lossSurface]);

  const traces: Data[] = useMemo(() => {
    const list: Data[] = [];
    if (!lossSurface || !gridBounds) return list;

    const { w_axis, b_axis, loss_matrix, max_loss_in_grid } = lossSurface;
    const zCeiling = Math.max(max_loss_in_grid * 1.35, 1.0);
    const wMargin = (gridBounds.wMax - gridBounds.wMin) * 0.25;
    const bMargin = (gridBounds.bMax - gridBounds.bMin) * 0.25;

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

    // 2. Punto inicial común real (desde la época 0 de la simulación activa)
    const simulatedStart = results[0]?.history[0];
    if (
      simulatedStart &&
      isFiniteNumber(simulatedStart.w) &&
      isFiniteNumber(simulatedStart.b)
    ) {
      if (viewMode === 'surface3d') {
        list.push({
          type: 'scatter3d',
          mode: 'markers',
          name: 'Inicio (w₀, b₀)',
          x: [simulatedStart.w],
          y: [simulatedStart.b],
          z: [Math.min(simulatedStart.loss, zCeiling)],
          marker: { color: '#facc15', size: 6, symbol: 'diamond' },
        });
      } else {
        list.push({
          type: 'scatter',
          mode: 'markers',
          name: 'Inicio (w₀, b₀)',
          x: [simulatedStart.w],
          y: [simulatedStart.b],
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

    // 4. Trayectorias animadas hasta currentEpoch (evitando deformar la escala por pasos divergidos)
    results.forEach((traj, idx) => {
      const color = getTrajectoryColor(idx);
      const slice = traj.history.filter(
        (snap) =>
          snap.epoch <= currentEpoch &&
          isFiniteNumber(snap.w) &&
          isFiniteNumber(snap.b) &&
          isFiniteNumber(snap.loss) &&
          snap.loss <= zCeiling &&
          snap.w >= gridBounds.wMin - wMargin &&
          snap.w <= gridBounds.wMax + wMargin &&
          snap.b >= gridBounds.bMin - bMargin &&
          snap.b <= gridBounds.bMax + bMargin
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
  }, [lossSurface, gridBounds, results, optimum, currentEpoch, viewMode]);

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
        range: gridBounds ? [gridBounds.wMin, gridBounds.wMax] : undefined,
        gridcolor: '#1e293b',
      },
      yaxis: {
        title: { text: 'Sesgo (b)' },
        range: gridBounds ? [gridBounds.bMin, gridBounds.bMax] : undefined,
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
    [viewMode, gridBounds]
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

      {!lossSurface ? (
        <div className="flex h-[360px] items-center justify-center text-xs text-slate-400">
          {isLoading
            ? 'Calculando superficie de pérdida L(w, b) desde la API...'
            : 'Sin superficie de pérdida cargada.'}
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
