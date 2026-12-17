"""Per-IP sliding-window rate limiter middleware (ADR-003)."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Callable

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window counter."""

    def __init__(
        self,
        max_requests: int = 60,
        window_seconds: int = 60,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self.max_requests = max(0, max_requests)
        self.window_seconds = max(1, window_seconds)
        self._clock = clock or time.monotonic
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, client_ip: str) -> tuple[bool, int, int]:
        """Check whether a request from client_ip is allowed.

        A max_requests value of 0 disables rate limiting.

        Returns:
            Tuple of (allowed, remaining_requests, retry_after_seconds).
        """
        if self.max_requests <= 0:
            return True, 0, 0

        now = self._clock()
        cutoff = now - self.window_seconds

        with self._lock:
            bucket = self._hits[client_ip]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                oldest = bucket[0]
                retry_after = max(1, int(self.window_seconds - (now - oldest)) + 1)
                return False, 0, retry_after

            bucket.append(now)
            remaining = max(0, self.max_requests - len(bucket))
            return True, remaining, 0


def extract_client_ip(request: Request) -> str:
    """Resolve real client IP, honoring X-Forwarded-For behind reverse proxies."""
    forwarded = request.headers.get("x-forwarded-for", "").strip()
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    real_ip = request.headers.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    """FastAPI middleware enforcing per-IP sliding-window rate limits."""

    def __init__(
        self,
        app,
        limiter: SlidingWindowRateLimiter,
        exempt_paths: tuple[str, ...] = ("/health", "/docs", "/openapi.json"),
    ) -> None:
        super().__init__(app)
        self._limiter = limiter
        self._exempt_paths = exempt_paths

    async def dispatch(self, request: Request, call_next) -> Response:
        if request.method == "OPTIONS" or request.url.path in self._exempt_paths:
            return await call_next(request)

        client_ip = extract_client_ip(request)
        allowed, remaining, retry_after = self._limiter.check(client_ip)
        if not allowed:
            return JSONResponse(
                status_code=429,
                content={
                    "detail": (
                        "Terlalu banyak permintaan dalam waktu singkat. "
                        f"Silakan tunggu {retry_after} detik sebelum mencoba lagi."
                    ),
                    "error": "rate_limit_exceeded",
                    "retry_after_seconds": retry_after,
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(self._limiter.max_requests),
                    "X-RateLimit-Remaining": "0",
                },
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(self._limiter.max_requests)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response
