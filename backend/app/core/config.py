from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "CivicAI"
    APP_ENV: str = "development"
    DEMO_MODE: bool = True
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    DATABASE_URL: str = ""
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    APP_JWT_SECRET: str = "civicai-dev-jwt-secret-change-in-production"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def effective_database_url(self) -> str:
        if self.APP_ENV.strip().lower() == "production":
            self.validate_production_security()
            if not self.DATABASE_URL.startswith(("postgresql://", "postgresql+psycopg://", "postgresql+psycopg2://")):
                raise RuntimeError("Production requires an explicit PostgreSQL DATABASE_URL.")
        if not self.DEMO_MODE and self.DATABASE_URL:
            if self.DATABASE_URL.startswith("postgresql://"):
                return self.DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)
            return self.DATABASE_URL
        return "sqlite:///./civicai_demo.db"

    @property
    def ai_demo_mode(self) -> bool:
        return self.DEMO_MODE or not bool(self.GEMINI_API_KEY.strip())

    def validate_production_security(self) -> None:
        if self.APP_ENV.strip().lower() != "production":
            return
        if self.DEMO_MODE:
            raise RuntimeError("Disable DEMO_MODE in production.")
        app_key = self.APP_JWT_SECRET.strip()
        if len(app_key) < 32 or app_key == Settings.model_fields["APP_JWT_SECRET"].default:
            raise RuntimeError("Set a unique, strong APP_JWT_SECRET in production.")
        provider_key = self.SUPABASE_JWT_SECRET.strip()
        if provider_key and (len(provider_key) < 32 or provider_key == app_key or not self.SUPABASE_URL.strip()):
            raise RuntimeError("Supabase JWT validation requires its own strong key and SUPABASE_URL.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
