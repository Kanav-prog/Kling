"""Sliding-window per-IP rate limiter for mutation and expensive analysis endpoints."""

from collections import deque
import math
from threading import Lock
import time

from fastapi import Request

from app.core.config import Settings
from app.core.errors import RateLimitExceededError


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter scoped to a FastAPI app instance."""

    def __init__(self, window_seconds: float = 60.0) -> None:
        self.window_seconds = window_seconds
        self._hits: dict[tuple[str, str], deque[float]] = {}
        self._lock = Lock()

    def check(self, bucket: str, client_key: str, max_requests: int) -> None:
        if max_requests <= 0:
            raise RateLimitExceededError(retry_after_seconds=int(self.window_seconds), bucket=bucket)

        now = time.monotonic()
        cutoff = now - self.window_seconds
        key = (bucket, client_key)

        with self._lock:
            q = self._hits.get(key)
            if q is None:
                q = deque()
                self._hits[key] = q

            while q and q[0] <= cutoff:
                q.popleft()

            if len(q) >= max_requests:
                oldest = q[0]
                retry_after = max(1, int(math.ceil(self.window_seconds - (now - oldest))))
                raise RateLimitExceededError(retry_after_seconds=retry_after, bucket=bucket)

            q.append(now)


def extract_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_hop = forwarded.split(",", 1)[0].strip()
        if first_hop:
            return first_hop
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_rate_limit(request: Request, settings: Settings, bucket: str, max_per_minute: int) -> None:
    if not settings.rate_limit_enabled:
        return
    limiter: SlidingWindowRateLimiter | None = getattr(request.app.state, "rate_limiter", None)
    if limiter is None:
        return
    client_ip = extract_client_ip(request)
    limiter.check(bucket=bucket, client_key=client_ip, max_requests=max_per_minute)
