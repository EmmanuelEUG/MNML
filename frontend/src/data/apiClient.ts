import type { AppError, DatasetGenerateRequest, DatasetGenerateResponse, DomainOrServerErrorBody, HealthResponse, HttpValidationErrorBody, LossSurfaceRequest, LossSurfaceResponse, PresetsResponse, TrainSimulationRequest, TrainSimulationResponse, } from '../domain/types';

const DEFAULT_API_BASE_URL = 'http://localhost:8000';

export function getApiBaseUrl(): string {
  const rawUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  const cleaned = rawUrl?.trim();
  if (!cleaned) {
    return DEFAULT_API_BASE_URL;
  }
  return cleaned.replace(/\/+$/, '');
}

export class ApiClientError extends Error {
  public readonly appError: AppError;

  constructor(appError: AppError) {
    super(appError.message);
    this.name = 'ApiClientError';
    this.appError = appError;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidationErrorBody(value: unknown): value is HttpValidationErrorBody {
  return isRecord(value) && Array.isArray(value.detail);
}

function isDomainOrServerErrorBody(
  value: unknown
): value is DomainOrServerErrorBody {
  return (
    isRecord(value) &&
    typeof value.error === 'string' &&
    typeof value.message === 'string'
  );
}

function formatFieldErrors(
  body: HttpValidationErrorBody
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const item of body.detail) {
    const locPath = Array.isArray(item.loc)
      ? item.loc
          .filter((segment) => segment !== 'body')
          .map((segment) => String(segment))
          .join('.')
      : 'payload';
    const key = locPath || 'payload';
    if (!fieldErrors[key]) {
      fieldErrors[key] = item.msg;
    }
  }
  return fieldErrors;
}

async function parseErrorResponse(
  response: Response
): Promise<AppError> {
  const status = response.status;
  let parsedBody: unknown = null;

  try {
    const text = await response.text();
    parsedBody = text ? JSON.parse(text) : null;
  } catch {
    parsedBody = null;
  }

  if (status === 422 && isValidationErrorBody(parsedBody)) {
    const fieldErrors = formatFieldErrors(parsedBody);
    const firstMessage =
      parsedBody.detail[0]?.msg ??
      'Los parámetros enviados no cumplen con la validación del servidor.';
    return {
      kind: 'validation_error',
      status,
      code: 'UNPROCESSABLE_ENTITY',
      message: firstMessage,
      fieldErrors,
      details: parsedBody.detail,
    };
  }

  if (status === 400) {
    if (isDomainOrServerErrorBody(parsedBody)) {
      return {
        kind: 'bad_request',
        status,
        code: parsedBody.error,
        message: parsedBody.message,
        details: parsedBody.details ?? null,
      };
    }
    return {
      kind: 'bad_request',
      status,
      code: 'BAD_REQUEST',
      message:
        'La petición generó una condición inválida o inestabilidad numérica.',
      details: parsedBody,
    };
  }

  if (status >= 500) {
    if (isDomainOrServerErrorBody(parsedBody)) {
      return {
        kind: 'server_error',
        status,
        code: parsedBody.error,
        message: parsedBody.message,
        details: parsedBody.details ?? null,
      };
    }
    return {
      kind: 'server_error',
      status,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Error interno al procesar la solicitud en el servidor.',
      details: parsedBody,
    };
  }

  if (isDomainOrServerErrorBody(parsedBody)) {
    return {
      kind: 'unknown_error',
      status,
      code: parsedBody.error,
      message: parsedBody.message,
      details: parsedBody.details ?? null,
    };
  }

  return {
    kind: 'unknown_error',
    status,
    code: `HTTP_${status}`,
    message: `Error inesperado del servidor (HTTP ${status}).`,
    details: parsedBody,
  };
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  timeoutMs?: number;
}

async function requestJson<TResponse>(
  path: string,
  options: RequestOptions = {}
): Promise<TResponse> {
  const { method = 'GET', body, timeoutMs = 15000 } = options;
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const appError = await parseErrorResponse(response);
      throw new ApiClientError(appError);
    }

    return (await response.json()) as TResponse;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    const isAbort =
      error instanceof DOMException && error.name === 'AbortError';

    const displayBase = baseUrl || window.location.origin;
    const networkError: AppError = {
      kind: 'network_error',
      code: isAbort ? 'REQUEST_TIMEOUT' : 'NETWORK_UNREACHABLE',
      message: isAbort
        ? `La petición a ${displayBase} excedió el tiempo de espera.`
        : `No fue posible conectar con el backend en ${displayBase}. Verifica que esté ejecutándose.`,
      details: error instanceof Error ? error.message : String(error),
    };

    throw new ApiClientError(networkError);
  } finally {
    window.clearTimeout(timerId);
  }
}

export function isApiClientError(error: unknown): error is ApiClientError {
  return error instanceof ApiClientError;
}

export function normalizeUnknownError(error: unknown): AppError {
  if (isApiClientError(error)) {
    return error.appError;
  }
  if (
    isRecord(error) &&
    typeof error.kind === 'string' &&
    typeof error.message === 'string'
  ) {
    return error as unknown as AppError;
  }
  return {
    kind: 'unknown_error',
    code: 'UNEXPECTED_ERROR',
    message:
      error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
    details: error,
  };
}

// ============================================================================
// Endpoints Formales bajo /api/v1/*
// ============================================================================

export const apiClient = {
  getHealth(timeoutMs = 4000): Promise<HealthResponse> {
    return requestJson<HealthResponse>('/api/v1/health', {
      method: 'GET',
      timeoutMs,
    });
  },

  getPresets(): Promise<PresetsResponse> {
    return requestJson<PresetsResponse>('/api/v1/presets', {
      method: 'GET',
    });
  },

  generateDataset(
    payload: DatasetGenerateRequest
  ): Promise<DatasetGenerateResponse> {
    return requestJson<DatasetGenerateResponse>('/api/v1/datasets/generate', {
      method: 'POST',
      body: payload,
    });
  },

  trainSimulation(
    payload: TrainSimulationRequest
  ): Promise<TrainSimulationResponse> {
    return requestJson<TrainSimulationResponse>('/api/v1/simulations/train', {
      method: 'POST',
      body: payload,
    });
  },

  getLossSurface(payload: LossSurfaceRequest): Promise<LossSurfaceResponse> {
    return requestJson<LossSurfaceResponse>('/api/v1/simulations/loss-surface', {
      method: 'POST',
      body: payload,
    });
  },
};