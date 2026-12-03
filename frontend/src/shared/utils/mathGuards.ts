import type { EpochSnapshot, TrajectoryResult } from '../../domain/types';

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function safeNumber(value: unknown, fallback = 0): number {
  return isFiniteNumber(value) ? value : fallback;
}

export function clampEpoch(epoch: number, maxEpoch: number): number {
  const safeMax = Math.max(0, Math.floor(safeNumber(maxEpoch, 0)));
  const safeTarget = Math.floor(safeNumber(epoch, 0));
  return Math.max(0, Math.min(safeMax, safeTarget));
}

export function formatMetric(
  value: unknown,
  decimals = 4,
  scientificThreshold = 1e6
): string {
  if (!isFiniteNumber(value)) {
    return 'No finito (divergido)';
  }
  const absVal = Math.abs(value);
  if (absVal !== 0 && (absVal >= scientificThreshold || absVal < 1e-4)) {
    return value.toExponential(Math.max(2, Math.min(4, decimals)));
  }
  return value.toFixed(decimals);
}

export function isSnapshotFinite(snap: EpochSnapshot): boolean {
  return (
    isFiniteNumber(snap.w) &&
    isFiniteNumber(snap.b) &&
    isFiniteNumber(snap.loss) &&
    isFiniteNumber(snap.grad_norm) &&
    (snap.grad_w === undefined || isFiniteNumber(snap.grad_w)) &&
    (snap.grad_b === undefined || isFiniteNumber(snap.grad_b))
  );
}

export function getMaxEpochAcrossResults(
  results: TrajectoryResult[] | undefined | null
): number {
  if (!Array.isArray(results) || results.length === 0) {
    return 0;
  }
  let maxLen = 0;
  for (const traj of results) {
    if (Array.isArray(traj.history) && traj.history.length > maxLen) {
      maxLen = traj.history.length;
    }
  }
  return Math.max(0, maxLen - 1);
}

export function getSnapshotAtEpoch(
  trajectory: TrajectoryResult,
  targetEpoch: number
): {
  snapshot: EpochSnapshot;
  epochIndexUsed: number;
  isDivergedAtOrBeforeEpoch: boolean;
  isFiniteValues: boolean;
} {
  const history = Array.isArray(trajectory.history) ? trajectory.history : [];
  const fallbackSnap: EpochSnapshot = {
    epoch: 0,
    w: safeNumber(trajectory.final_w, 0),
    b: safeNumber(trajectory.final_b, 0),
    loss: safeNumber(trajectory.final_loss, 0),
    grad_norm: 0,
  };

  if (history.length === 0) {
    return {
      snapshot: fallbackSnap,
      epochIndexUsed: 0,
      isDivergedAtOrBeforeEpoch: trajectory.status === 'diverged',
      isFiniteValues: isSnapshotFinite(fallbackSnap),
    };
  }

  const safeEpoch = Math.max(0, Math.floor(safeNumber(targetEpoch, 0)));
  const idx = Math.min(safeEpoch, history.length - 1);
  const rawSnap = history[idx] ?? history[history.length - 1];

  const divEpoch =
    trajectory.divergence_epoch !== null &&
    isFiniteNumber(trajectory.divergence_epoch)
      ? trajectory.divergence_epoch
      : null;

  const isDivergedAtOrBeforeEpoch =
    trajectory.status === 'diverged' &&
    (divEpoch === null || safeEpoch >= divEpoch || idx >= history.length - 1);

  return {
    snapshot: rawSnap,
    epochIndexUsed: idx,
    isDivergedAtOrBeforeEpoch,
    isFiniteValues: isSnapshotFinite(rawSnap),
  };
}