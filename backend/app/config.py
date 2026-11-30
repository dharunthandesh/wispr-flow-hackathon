import os
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_DEV_SECRET = "dev-only-ephemeral-secret-change-in-production"


class Settings(BaseSettings):
    app_env: str = "development"
    database_url: str = "sqlite:///./asha_udhavi_dev.db"
    secret_key: str = os.getenv("SECRET_KEY", _DEFAULT_DEV_SECRET)
    access_token_expire_minutes: int = 480
    cors_origins: str = "http://localhost:5173,http://localhost:4173"

    # Local dev seeding credentials (overridable via environment variables)
    demo_worker_password: str = "worker-demo-123"
    demo_supervisor_password: str = "supervisor-demo-123"
    demo_admin_password: str = "admin-demo-123"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if settings.app_env == "production":
        if (
            not settings.secret_key
            or settings.secret_key == _DEFAULT_DEV_SECRET
            or "REPLACE_WITH" in settings.secret_key
            or len(settings.secret_key) < 32
        ):
            raise RuntimeError(
                "SECRET_KEY must be configured with a strong random (>=32 char) secret in production."
            )
    return settings
