"""FastAPI application entrypoint for AWS Route 53 Clone."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import APP_DESCRIPTION, APP_TITLE, APP_VERSION, get_allowed_origins
from app.database import init_db
from app.repository import DomainError, get_db_counts
from app.routers import auth, hosted_zones, records
from app.schemas import HealthResponse
from app.seed import seed_database_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_database_if_empty()
    yield


app = FastAPI(
    title=APP_TITLE,
    version=APP_VERSION,
    description=APP_DESCRIPTION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(DomainError)
async def domain_error_handler(_request, exc: DomainError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message},
    )


@app.get("/", tags=["System"])
def root():
    """Root endpoint providing API metadata and documentation links."""
    return {
        "service": APP_TITLE,
        "version": APP_VERSION,
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check():
    """Health check endpoint verifying SQLite database connectivity."""
    zones_count, records_count = get_db_counts()
    return {
        "status": "healthy",
        "database": "sqlite",
        "hosted_zones_count": zones_count,
        "records_count": records_count,
        "version": APP_VERSION,
    }


app.include_router(auth.router)
app.include_router(hosted_zones.router)
app.include_router(records.router)
