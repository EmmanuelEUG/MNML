import React from 'react';
import { CheckCircle2, Layers, X } from 'lucide-react'; import type { ScenarioPreset } from '../../../domain/types';

interface PresetSelectorModalProps {
  isOpen: boolean;
  presets: ScenarioPreset[];
  selectedPresetId: string | null;
  onClose: () => void;
  onSelectPreset: (preset: ScenarioPreset) => void;
}

export const PresetSelectorModal: React.FC<PresetSelectorModalProps> = ({
  isOpen,
  presets,
  selectedPresetId,
  onClose,
  onSelectPreset,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">
              Seleccionar Escenario Preconfigurado (/api/v1/presets)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de escenarios"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-1">
          {presets.map((preset) => {
            const isSelected = preset.id === selectedPresetId;
            return (
              <div
                key={preset.id}
                className={`rounded-xl border p-4 transition ${
                  isSelected
                    ? 'border-indigo-500/60 bg-indigo-500/10'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        {preset.name}
                      </h3>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Activo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      {preset.description}
                    </p>
                    <div className="pt-1 flex flex-wrap gap-2 font-mono text-[11px] text-slate-300">
                      <span>N={preset.default_dataset_params.n_samples}</span>
                      <span>·</span>
                      <span>
                        w_real={preset.default_dataset_params.true_w}, b_real=
                        {preset.default_dataset_params.true_b}
                      </span>
                      <span>·</span>
                      <span>σ={preset.default_dataset_params.noise_std}</span>
                      <span>·</span>
                      <span>
                        (w₀, b₀)=({preset.default_initial_params.initial_w},{' '}
                        {preset.default_initial_params.initial_b})
                      </span>
                      <span>·</span>
                      <span>T={preset.default_initial_params.epochs}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPreset(preset)}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
                  >
                    Cargar escenario
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};