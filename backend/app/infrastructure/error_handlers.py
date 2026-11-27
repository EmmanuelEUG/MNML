"""Manejadores globales: traducen excepciones a las respuestas de error del contrato."""

import logging
import uuid

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.domain.errors import DomainError
from app.infrastructure.schemas.common_schemas import ErrorResponse

logger = logging.getLogger("mnml.api")

TRACE_ID_LENGTH = 6


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(DomainError, _handle_domain_error)
    app.add_exception_handler(Exception, _handle_unexpected_error)


async def _handle_domain_error(request: Request, exc: DomainError) -> JSONResponse:
    body = ErrorResponse(error=exc.code, message=str(exc))
    return JSONResponse(status_code=status.HTTP_400_BAD_REQUEST, content=body.model_dump())


async def _handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    trace_id = uuid.uuid4().hex[:TRACE_ID_LENGTH]
    logger.error("Error no controlado (trace %s)", trace_id, exc_info=exc)
    body = ErrorResponse(
        error="INTERNAL_SERVER_ERROR",
        message="Error interno al procesar el algoritmo.",
        details=f"Traceback id: {trace_id}",
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content=body.model_dump()
    )
