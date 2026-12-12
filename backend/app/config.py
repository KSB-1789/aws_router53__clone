"""Application configuration loaded from environment variables."""

import os
from pathlib import Path
from typing import List


BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = str(BASE_DIR / "data" / "route53.db")


def get_db_path() -> str:
    """Return the configured SQLite database file path."""
    return os.environ.get("ROUTE53_DB_PATH", DEFAULT_DB_PATH)


def get_allowed_origins() -> List[str]:
    """Parse ALLOWED_ORIGINS comma-separated environment variable."""
    raw = os.environ.get(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:3000"]


APP_TITLE = "AWS Route 53 Clone API"
APP_VERSION = "1.0.0"
APP_DESCRIPTION = (
    "Production-clean AWS Route 53 management console backend with FastAPI, "
    "Pydantic v2, and SQLite persistence."
)
