"""
app/core/config.py — Kestrel Application Settings
===================================================
All configuration is read from environment variables with sensible
development defaults. Override via a .env file or container env vars.
"""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql://kestrel:kestrel@localhost:5432/kestrel"

    # Redis / Celery broker
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT auth
    SECRET_KEY: str = "change-me-in-production-use-a-long-random-string"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # App meta
    APP_NAME: str = "Kestrel"
    APP_VERSION: str = "0.1.0"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


settings = Settings()
