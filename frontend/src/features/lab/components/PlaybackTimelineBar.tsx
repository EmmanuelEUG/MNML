import React from 'react';
import { FastForward, Pause, Play, Rewind, SkipBack, SkipForward, } from 'lucide-react'; import type { PlaybackSpeed } from '../../../domain/types';

interface PlaybackTimelineBarProps {
  currentEpoch: number;
  maxEpoch: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onTogglePlay: () => void;
  onSeek: (epoch: number) => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export const PlaybackTimelineBar: React.FC<PlaybackTimelineBarProps> = ({
  currentEpoch,
  maxEpoch,
  isPlaying,
  speed,
  onTogglePlay,
  onSeek,
  onStepForward,
  onStepBackward,
  onJumpStart,
  onJumpEnd,
  onChangeSpeed,
}) => {
  const disabled = maxEpoch <= 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onJumpStart}
          title="Ir a época 0"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={disabled || currentEpoch <= 0}
          onClick={onStepBackward}
          title="Retroceder 1 época"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
        >
          <Rewind className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onTogglePlay}
          title={isPlaying ? 'Pausar reproducción' : 'Reproducir trayectorias'}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
        >
          {isPlaying ? (
            <>
              <Pause className="h-3.5 w-3.5 fill-current" />
              <span>Pausar</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Reproducir</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={disabled || currentEpoch >= maxEpoch}
          onClick={onStepForward}
          title="Avanzar 1 época"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
        >
          <FastForward className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onJumpEnd}
          title="Ir al final"
          className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex min-w-[200px] flex-1 items-center gap-3">
        <span className="font-mono text-xs text-slate-300 whitespace-nowrap">
          Época {currentEpoch} / {maxEpoch}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(0, maxEpoch)}
          value={Math.min(currentEpoch, Math.max(0, maxEpoch))}
          disabled={disabled}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Línea de tiempo de épocas"
          className="h-2 w-full cursor-pointer accent-indigo-500 disabled:opacity-40"
        />
      </div>

      <div className="flex items-center gap-1">
        <span className="mr-1 text-xs text-slate-400">Vel:</span>
        {SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChangeSpeed(option)}
            className={`rounded-md px-2 py-1 font-mono text-xs font-medium transition ${
              speed === option
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {option}x
          </button>
        ))}
      </div>
    </div>
  );
};