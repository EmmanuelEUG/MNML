import { useCallback, useEffect, useMemo, useRef } from 'react'; import type { ActiveSnapshotAtEpoch, PlaybackSpeed, } from '../../../domain/types';
import { useLabStore } from '../../../store/useLabStore';
import { clampEpoch, getMaxEpochAcrossResults, getSnapshotAtEpoch, } from '../../../shared/utils/mathGuards';

const BASE_EPOCHS_PER_SECOND = 24;

export function usePlaybackViewModel() {
  const simulation = useLabStore((s) => s.simulation);
  const currentEpoch = useLabStore((s) => s.currentEpoch);
  const isPlaying = useLabStore((s) => s.isPlaying);
  const playbackSpeed = useLabStore((s) => s.playbackSpeed);
  const setCurrentEpoch = useLabStore((s) => s.setCurrentEpoch);
  const setIsPlaying = useLabStore((s) => s.setIsPlaying);
  const setPlaybackSpeed = useLabStore((s) => s.setPlaybackSpeed);

  const maxEpoch = useMemo(
    () => getMaxEpochAcrossResults(simulation?.results),
    [simulation?.results]
  );

  const safeCurrentEpoch = useMemo(
    () => clampEpoch(currentEpoch, maxEpoch),
    [currentEpoch, maxEpoch]
  );

  const accumulatorRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameTimeRef.current = null;
      accumulatorRef.current = 0;
      return;
    }

    if (maxEpoch <= 0) {
      setIsPlaying(false);
      return;
    }

    let frameId = 0;

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const deltaSeconds = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      const epochsPerSec = BASE_EPOCHS_PER_SECOND * playbackSpeed;
      accumulatorRef.current += deltaSeconds * epochsPerSec;

      const stepsToAdvance = Math.floor(accumulatorRef.current);
      if (stepsToAdvance >= 1) {
        accumulatorRef.current -= stepsToAdvance;
        const latestEpoch = useLabStore.getState().currentEpoch;
        const nextEpoch = Math.min(maxEpoch, latestEpoch + stepsToAdvance);
        setCurrentEpoch(nextEpoch);

        if (nextEpoch >= maxEpoch) {
          setIsPlaying(false);
          return;
        }
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      lastFrameTimeRef.current = null;
    };
  }, [isPlaying, maxEpoch, playbackSpeed, setCurrentEpoch, setIsPlaying]);

  const togglePlay = useCallback(() => {
    if (maxEpoch <= 0) return;
    if (!isPlaying && safeCurrentEpoch >= maxEpoch) {
      setCurrentEpoch(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying(!isPlaying);
  }, [isPlaying, maxEpoch, safeCurrentEpoch, setCurrentEpoch, setIsPlaying]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, [setIsPlaying]);

  const seekEpoch = useCallback(
    (target: number) => {
      setIsPlaying(false);
      setCurrentEpoch(clampEpoch(target, maxEpoch));
    },
    [maxEpoch, setCurrentEpoch, setIsPlaying]
  );

  const stepForward = useCallback(() => {
    setIsPlaying(false);
    setCurrentEpoch(clampEpoch(safeCurrentEpoch + 1, maxEpoch));
  }, [maxEpoch, safeCurrentEpoch, setCurrentEpoch, setIsPlaying]);

  const stepBackward = useCallback(() => {
    setIsPlaying(false);
    setCurrentEpoch(clampEpoch(safeCurrentEpoch - 1, maxEpoch));
  }, [maxEpoch, safeCurrentEpoch, setCurrentEpoch, setIsPlaying]);

  const jumpToStart = useCallback(() => {
    setIsPlaying(false);
    setCurrentEpoch(0);
  }, [setCurrentEpoch, setIsPlaying]);

  const jumpToEnd = useCallback(() => {
    setIsPlaying(false);
    setCurrentEpoch(maxEpoch);
  }, [maxEpoch, setCurrentEpoch, setIsPlaying]);

  const changeSpeed = useCallback(
    (speed: PlaybackSpeed) => {
      setPlaybackSpeed(speed);
    },
    [setPlaybackSpeed]
  );

  const simulationResults = simulation?.results;

  const activeSnapshots: ActiveSnapshotAtEpoch[] = useMemo(() => {
    if (!simulationResults) return [];
    return simulationResults.map((traj) => {
      const resolved = getSnapshotAtEpoch(traj, safeCurrentEpoch);
      return {
        experimentId: traj.experiment_id,
        label: traj.label,
        status: traj.status,
        isDivergedAtOrBeforeEpoch: resolved.isDivergedAtOrBeforeEpoch,
        divergenceEpoch: traj.divergence_epoch,
        epochIndexUsed: resolved.epochIndexUsed,
        snapshot: resolved.snapshot,
        isFiniteValues: resolved.isFiniteValues,
      };
    });
  }, [simulationResults, safeCurrentEpoch]);

  return {
    currentEpoch: safeCurrentEpoch,
    maxEpoch,
    isPlaying,
    playbackSpeed,
    activeSnapshots,
    togglePlay,
    pause,
    seekEpoch,
    stepForward,
    stepBackward,
    jumpToStart,
    jumpToEnd,
    changeSpeed,
  };
}