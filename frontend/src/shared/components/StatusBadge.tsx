import React from 'react';
import type { SimulationStatus } from '../../domain/types';

interface StatusBadgeProps {
  status: SimulationStatus;
  divergenceEpoch?: number | null;
  convergenceEpoch?: number | null;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  divergenceEpoch,
  convergenceEpoch,
}) => {
  if (status === 'diverged') {
    const epochLabel =
      typeof divergenceEpoch === 'number' && Number.isFinite(divergenceEpoch)
        ? ` (época ${divergenceEpoch})`
        : '';
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-medium text-rose-300 border border-rose-500/30">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
        Divergió{epochLabel}
      </span>
    );
  }

  if (status === 'converged') {
    const epochLabel =
      typeof convergenceEpoch === 'number' && Number.isFinite(convergenceEpoch)
        ? ` (época ${convergenceEpoch})`
        : '';
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-500/30">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Convergió{epochLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300 border border-amber-500/30">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
      Máx. épocas
    </span>
  );
};