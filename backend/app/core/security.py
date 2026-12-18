"""Security middleware, request payload size bounds, and secret scrubbing."""

import re
import time
import uuid
import logging
from typing import Callable

from fastapi import Request, Response, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.logging import request_id_ctx

logger = logging.getLogger("cloudwise.http")

_SECRET_PATTERNS = (
    re.compile(r"(?i)(api[_-]?key|secret|password|passwd|token|authorization)\s*[:=]\s*['\"]?[^\s,'\";]+"),
    re.compile(r"gh[pousr]_[A-Za-z0-9_]{20,}"),
    re.compile(r"postgres(?:ql)?(?:\+psycopg)?://[^\s'\"<>]+"),
)


def scrub_secrets(text: str) -> str:
    """Redact credential-like patterns from untrusted manifest text before storage or display."""
    cleaned = text
    for pattern in _SECRET_PATTERNS:
        cleaned = pattern.sub("[REDACTED_CREDENTIAL]", cleaned)
    return cleaned


class SecurityAndTelemetryMiddleware(BaseHTTPMiddleware):
    """Enforces request body size limits, attaches correlation IDs, and sets security headers."""

    def __init__(self, app, max_body_bytes: int = 524_288) -> None:  # type: ignore[no-untyped-def]
        super().__init__(app)
        self.max_body_bytes = max_body_bytes

    async def dispatch(self, request: Request, call_next: Callable) -> Response:  # type: ignore[type-arg]
        req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = request_id_ctx.set(req_id)
        started = time.perf_counter()

        try:
            content_length = request.headers.get("content-length")
            if content_length is not None:
                try:
                    if int(content_length) > self.max_body_bytes:
                        return JSONResponse(
                            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            content={
                                "error": {
                                    "code": "PAYLOAD_TOO_LARGE",
                                    "message": f"Request body exceeds limit of {self.max_body_bytes} bytes.",
                                    "details": {"max_bytes": self.max_body_bytes},
                                    "request_id": req_id,
                                }
                            },
                            headers={"X-Request-ID": req_id},
                        )
                except ValueError:
                    pass

            body = await request.body()
            if len(body) > self.max_body_bytes:
                return JSONResponse(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    content={
                        "error": {
                            "code": "PAYLOAD_TOO_LARGE",
                            "message": f"Request body exceeds limit of {self.max_body_bytes} bytes.",
                            "details": {"max_bytes": self.max_body_bytes},
                            "request_id": req_id,
                        }
                    },
                    headers={"X-Request-ID": req_id},
                )

            response = await call_next(request)
            elapsed_ms = round((time.perf_counter() - started) * 1000, 2)

            response.headers["X-Request-ID"] = req_id
            response.headers["X-Response-Time-Ms"] = str(elapsed_ms)
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

            logger.info(
                "%s %s -> %s (%.2f ms)",
                request.method,
                request.url.path,
                response.status_code,
                elapsed_ms,
            )
            return response
        finally:
            request_id_ctx.reset(token)
