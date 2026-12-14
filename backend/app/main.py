import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.database import create_db_and_tables
from app.routers import auth, books, categories, loans, public, reports, reservations, users
from app.security import limiter

load_dotenv()


@asynccontextmanager
async def lifespan(_: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(
    title="SiPustaka API",
    description="Sistem Informasi Manajemen Perpustakaan Berbasis Web (FastAPI + SQLModel + NeonDB)",
    version="1.0.0",
    lifespan=lifespan,
)

# Rate limiting setup (slowapi)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore[arg-type]

# Dynamic CORS origins from environment
raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173")
cors_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next) -> Response:
    """Attach baseline HTTP security headers to every response."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "SiPustaka API"}


app.include_router(auth.router)
app.include_router(public.router)
app.include_router(categories.router)
app.include_router(books.router)
app.include_router(users.router)
app.include_router(loans.router)
app.include_router(reservations.router)
app.include_router(reports.router)
