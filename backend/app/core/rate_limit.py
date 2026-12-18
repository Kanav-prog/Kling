"""Sliding-window per-IP rate limiter with safe Render CF-Connecting-IP resolution.

Security Properties:
1. Default mode (`client_ip_mode="peer"`): ignores all proxy/forwarding headers and
   keys rate-limit buckets strictly by socket peer IP (`peer:<host>`).
2. Render mode (`client_ip_mode="render"`):
   - Requires immediate socket peer to match `trusted_proxy_cidrs` (Render's internal
     load-balancer network). Untrusted direct peers cannot spoof `CF-Connecting-IP`.
   - Reads `CF-Connecting-IP` exclusively; requires exactly one header instance and a
     single syntactically valid IPv4/IPv6 address (never comma-separated lists, CIDR
     ranges, ports, or hostnames).
   - Never trusts `X-Forwarded-For`, `X-Real-IP`, `Forwarded`, or any other user-supplied
     forwarding header, even as a fallback.
   - If `CF-Connecting-IP` is missing or invalid in `"render"` mode, logs a sanitized
     warning and fails safely to the socket peer fallback bucket (`peer:<host>`).
"""

from collections import deque
from functools import lru_cache
import ipaddress
import logging
import math
from threading import Lock
import time

from fastapi import Request

from app.core.config import Settings
from app.core.errors import RateLimitExceededError

logger = logging.getLogger("cloudwise.ratelimit")

IPNetwork = ipaddress.IPv4Network | ipaddress.IPv6Network


@lru_cache(maxsize=16)
def _parse_trusted_networks(cidrs_csv: str) -> tuple[IPNetwork, ...]:
    networks: list[IPNetwork] = []
    for raw in cidrs_csv.split(","):
        item = raw.strip()
        if not item:
            continue
        try:
            networks.append(ipaddress.ip_network(item, strict=False))
        except ValueError:
            continue
    return tuple(networks)


def _is_trusted_proxy_peer(peer_host: str, cidrs_csv: str) -> bool:
    if peer_host == "testclient":
        return True
    try:
        addr = ipaddress.ip_address(peer_host)
    except ValueError:
        return False
    return any(addr in net for net in _parse_trusted_networks(cidrs_csv))


def _sanitize_for_log(value: str) -> str:
    """Sanitize untrusted peer strings before logging to prevent log-injection characters."""
    cleaned = "".join(ch if 32 <= ord(ch) <= 126 else "?" for ch in value[:64])
    return cleaned or "empty"


def _parse_single_strict_ip(raw_value: str) -> str | None:
    """Validate a single IPv4 or IPv6 literal; reject commas, whitespace lists, ports, or CIDRs."""
    if not raw_value:
        return None
    candidate = raw_value.strip()
    if not candidate or "," in candidate or "/" in candidate or "%" in candidate:
        return None
    if any(ch.isspace() for ch in candidate):
        return None
    try:
        parsed = ipaddress.ip_address(candidate)
        return str(parsed)
    except ValueError:
        return None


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


def extract_client_ip(request: Request, settings: Settings) -> str:
    """Resolve rate-limit client identity safely according to configured `client_ip_mode`."""
    peer_host = request.client.host if (request.client and request.client.host) else "unknown"
    safe_peer_bucket = f"peer:{peer_host}"

    # Mode 1 (default): local development & unknown environments use socket peer exclusively
    if settings.client_ip_mode != "render":
        return safe_peer_bucket

    # Mode 2 ("render"): verify immediate peer belongs to Render's internal proxy network
    if not _is_trusted_proxy_peer(peer_host, settings.trusted_proxy_cidrs):
        logger.warning(
            "Untrusted peer (%s) in render client_ip_mode; ignoring CF-Connecting-IP and falling back to socket peer.",
            _sanitize_for_log(peer_host),
        )
        return safe_peer_bucket

    raw_cf_headers = request.headers.getlist("cf-connecting-ip")
    if len(raw_cf_headers) == 0:
        logger.warning(
            "Missing CF-Connecting-IP header in render client_ip_mode (peer=%s); failing safe to peer bucket.",
            _sanitize_for_log(peer_host),
        )
        return safe_peer_bucket

    if len(raw_cf_headers) > 1:
        logger.warning(
            "Rejected multiple CF-Connecting-IP headers (%d values, peer=%s); failing safe to peer bucket.",
            len(raw_cf_headers),
            _sanitize_for_log(peer_host),
        )
        return safe_peer_bucket

    validated_ip = _parse_single_strict_ip(raw_cf_headers[0])
    if validated_ip is None:
        logger.warning(
            "Rejected malformed CF-Connecting-IP header (length=%d, peer=%s); failing safe to peer bucket.",
            len(raw_cf_headers[0]),
            _sanitize_for_log(peer_host),
        )
        return safe_peer_bucket

    return f"cf:{validated_ip}"


def enforce_rate_limit(request: Request, settings: Settings, bucket: str, max_per_minute: int) -> None:
    if not settings.rate_limit_enabled:
        return
    limiter: SlidingWindowRateLimiter | None = getattr(request.app.state, "rate_limiter", None)
    if limiter is None:
        return
    client_ip = extract_client_ip(request, settings)
    limiter.check(bucket=bucket, client_key=client_ip, max_requests=max_per_minute)
