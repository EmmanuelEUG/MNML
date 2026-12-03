export const TRAJECTORY_COLORS = ['#38bdf8', '#f43f5e', '#a855f7'] as const;

export function getTrajectoryColor(index: number): string {
  return TRAJECTORY_COLORS[index % TRAJECTORY_COLORS.length];
}
