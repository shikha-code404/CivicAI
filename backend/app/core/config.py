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
        if not self.DEMO_MODE and self.DATABASE_URL:
            return self.DATABASE_URL
        return "sqlite:///./civicai_demo.db"

    @property
    def ai_demo_mode(self) -> bool:
        return self.DEMO_MODE or not bool(self.GEMINI_API_KEY.strip())

    def validate_production_security(self) -> None:
        if (
            self.APP_ENV.lower() == "production"
            and not self.SUPABASE_JWT_SECRET.strip()
            and self.APP_JWT_SECRET == "civicai-dev-jwt-secret-change-in-production"
        ):
            raise RuntimeError(
                "Insecure default APP_JWT_SECRET cannot be used when APP_ENV=production."
            )


@lru_cache
def get_settings() -> Settings:
    return Settings()
