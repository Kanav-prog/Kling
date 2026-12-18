"""Structured API error handling and custom domain exceptions."""

import logging
from typing import Any

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError

from app.core.logging import request_id_ctx

logger = logging.getLogger("cloudwise.errors")


class CloudwiseError(Exception):
    """Base exception for deterministic structured API error responses."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details


class DomainValidationError(CloudwiseError):
    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(
            code="DOMAIN_VALIDATION_ERROR",
            message=message,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            details=details,
        )


class DatabaseUnavailableError(CloudwiseError):
    def __init__(self, message: str = "PostgreSQL database is not configured or unreachable.") -> None:
        super().__init__(
            code="DATABASE_UNAVAILABLE",
            message=message,
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class ResourceNotFoundError(CloudwiseError):
    def __init__(self, resource: str, identifier: str) -> None:
        super().__init__(
            code="RESOURCE_NOT_FOUND",
            message=f"{resource} '{identifier}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )


class UntrustedRepositoryError(CloudwiseError):
    def __init__(self, message: str, status_code: int = status.HTTP_400_BAD_REQUEST) -> None:
        super().__init__(
            code="UNTRUSTED_REPOSITORY_INPUT",
            message=message,
            status_code=status_code,
        )


class ScenarioUnauthorizedError(CloudwiseError):
    def __init__(self, message: str = "Missing X-Scenario-Edit-Token header required for mutation.") -> None:
        super().__init__(
            code="SCENARIO_TOKEN_REQUIRED",
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class ScenarioForbiddenError(CloudwiseError):
    def __init__(
        self,
        message: str = "Invalid scenario edit token. Only the creator can modify or delete this scenario.",
    ) -> None:
        super().__init__(
            code="INVALID_SCENARIO_TOKEN",
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
        )


class RateLimitExceededError(CloudwiseError):
    def __init__(self, retry_after_seconds: int, bucket: str) -> None:
        super().__init__(
            code="RATE_LIMIT_EXCEEDED",
            message=f"Rate limit exceeded for {bucket}. Retry after {retry_after_seconds} seconds.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            details={"retry_after_seconds": retry_after_seconds, "bucket": bucket},
        )
        self.retry_after_seconds = retry_after_seconds


def _error_envelope(code: str, message: str, details: Any = None) -> dict[str, Any]:
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details,
            "request_id": request_id_ctx.get(),
        }
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Attach uniform structured error handlers to the FastAPI instance."""

    @app.exception_handler(CloudwiseError)
    async def handle_cloudwise_error(_request: Request, exc: CloudwiseError) -> JSONResponse:
        headers: dict[str, str] = {}
        if isinstance(exc, RateLimitExceededError):
            headers["Retry-After"] = str(exc.retry_after_seconds)
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_envelope(exc.code, exc.message, exc.details),
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        sanitized_errors = [
            {
                "loc": [str(part) for part in err.get("loc", [])],
                "msg": err.get("msg", "Invalid input"),
                "type": err.get("type", "validation_error"),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=_error_envelope(
                code="REQUEST_VALIDATION_ERROR",
                message="Incoming request payload failed schema validation.",
                details=sanitized_errors,
            ),
        )

    @app.exception_handler(HTTPException)
    async def handle_http_exception(_request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_envelope(
                code=f"HTTP_{exc.status_code}",
                message=str(exc.detail),
            ),
        )

    @app.exception_handler(IntegrityError)
    async def handle_integrity_error(_request: Request, _exc: IntegrityError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content=_error_envelope(
                code="DATABASE_CONSTRAINT_VIOLATION",
                message="Database integrity constraint or uniqueness rule violated.",
            ),
        )

    @app.exception_handler(OperationalError)
    async def handle_operational_error(_request: Request, _exc: OperationalError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=_error_envelope(
                code="DATABASE_UNAVAILABLE",
                message="PostgreSQL database connection failed or was interrupted.",
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server exception: %s", exc.__class__.__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_envelope(
                code="INTERNAL_SERVER_ERROR",
                message="An unexpected internal error occurred.",
            ),
        )
