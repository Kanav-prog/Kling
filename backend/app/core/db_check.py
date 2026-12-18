"""CLI diagnostic utility to verify live PostgreSQL connectivity."""

import json
import sys

from app.core.config import get_settings
from app.core.database import check_database_health


def main() -> int:
    settings = get_settings()
    status = check_database_health(settings)
    print(
        json.dumps(
            {
                "configured": status.configured,
                "connected": status.connected,
                "dialect": status.dialect,
                "latency_ms": status.latency_ms,
                "detail": status.detail,
            },
            indent=2,
        )
    )
    return 0 if status.connected else 1


if __name__ == "__main__":
    sys.exit(main())
