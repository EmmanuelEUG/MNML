import React from 'react';
import { AlertTriangle, RefreshCw, X } from 'lucide-react'; import type { AppError } from '../../domain/types';

interface ErrorBannerProps {
  error: AppError | null;
  onDismiss: () => void;
  onRetry?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  error,
  onDismiss,
  onRetry,
}) => {
  if (!error) return null;

  const isValidation = error.kind === 'validation_error';
  const isCriticalServer = error.kind === 'server_error';

  const containerStyle = isCriticalServer
    ? 'border-rose-500/50 bg-rose-950/60 text-rose-100'
    : isValidation
      ? 'border-amber-500/50 bg-amber-950/50 text-amber-100'
      : 'border-orange-500/40 bg-orange-950/45 text-orange-100';

  const fieldEntries = error.fieldErrors
    ? Object.entries(error.fieldErrors)
    : [];

  return (
    <div
      role="alert"
      className={`rounded-xl border px-4 py-3 text-sm shadow-lg transition-all ${containerStyle}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">
                {error.code ? `[${error.code}]` : 'Aviso del sistema'}
              </span>
              {typeof error.status === 'number' && (
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">
                  HTTP {error.status}
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              {error.message}
            </p>
            {fieldEntries.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-amber-200">
                {fieldEntries.map(([field, msg]) => (
                  <li key={field}>
                    <span className="font-mono font-medium">{field}</span>: {msg}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reintentar
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar notificación de error"
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};