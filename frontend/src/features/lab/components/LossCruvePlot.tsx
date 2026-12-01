import React from 'react';
import { Activity, Cpu, Layers, RotateCcw, Wifi, WifiOff, } from 'lucide-react'; import type { BackendConnectionStatus } from '../../../domain/types';

interface HeaderBarProps {
  backendStatus: BackendConnectionStatus;
  useMockFallback: boolean;
  selectedPresetName: string | null;
  onOpenPresets: () => void;
  onCheckHealth: () => void;
  onResetDemo: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  backendStatus,
  useMockFallback,
  selectedPresetName,
  onOpenPresets,
  onCheckHealth,
  onResetDemo,
}) => {
  const isOnline = backendStatus === 'online' && !useMockFallback;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
          <Cpu className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold tracking-tight text-white">
              MNML Lab
            </h1>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300 border border-slate-700">
              ŷ = w·x + b
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Laboratorio comparativo de neurona lineal y descenso del gradiente
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenPresets}
          className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25 transition"
        >
          <Layers className="h-3.5 w-3.5 text-indigo-300" />
          <span>{selectedPresetName ?? 'Escenarios SaaS'}</span>
        </button>

        <button
          type="button"
          onClick={onCheckHealth}
          title="Verificar conexión con /api/v1/health"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            isOnline
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
          }`}
        >
          {backendStatus === 'checking' ? (
            <Activity className="h-3.5 w-3.5 animate-pulse" />
          ) : isOnline ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span>
            {backendStatus === 'checking'
              ? 'Verificando API...'
              : isOnline
                ? 'API /v1 Conectada'
                : 'Modo Simulación Local'}
          </span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          title="Restaurar demo calibrada"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Demo</span>
        </button>
      </div>
    </header>
  );
};