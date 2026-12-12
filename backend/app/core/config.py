import os
from pydantic import model_validator

try:
    from pydantic_settings import BaseSettings, SettingsConfigDict

    class Settings(BaseSettings):
        app_name: str = "Job Search CRM & Application Optimization Engine"
        environment: str = "development"
        debug: bool = True

        database_url: str = "postgresql+asyncpg://jobcrm:jobcrm_dev_password@localhost:5432/jobcrm_db"
        alembic_database_url: str = ""

        jwt_secret_key: str = "dev-secret-change-me-in-production-min-32-chars"
        jwt_algorithm: str = "HS256"
        access_token_expire_minutes: int = 60

        allowed_origins: str = "http://localhost:5173"

        openai_api_key: str = ""
        openai_model: str = "gpt-6-luna"

        model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

        @model_validator(mode="after")
        def normalize_database_urls(self) -> "Settings":
            raw_db = self.database_url
            if raw_db.startswith("postgres://"):
                raw_db = "postgresql://" + raw_db[len("postgres://"):]

            if raw_db.startswith("postgresql://"):
                self.database_url = "postgresql+asyncpg://" + raw_db[len("postgresql://"):]

            if not self.alembic_database_url:
                if self.database_url.startswith("postgresql+asyncpg://"):
                    self.alembic_database_url = (
                            "postgresql+psycopg://" + self.database_url[len("postgresql+asyncpg://"):]
                    )
                else:
                    self.alembic_database_url = self.database_url
            elif self.alembic_database_url.startswith("postgres://"):
                self.alembic_database_url = (
                        "postgresql+psycopg://" + self.alembic_database_url[len("postgres://"):]
                )
            elif self.alembic_database_url.startswith("postgresql://"):
                self.alembic_database_url = (
                        "postgresql+psycopg://" + self.alembic_database_url[len("postgresql://"):]
                )
            return self

        @property
        def cors_origins(self) -> list[str]:
            return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

except ImportError:
    from pydantic import BaseModel

    class Settings(BaseModel):
        app_name: str = os.getenv("APP_NAME", "Job Search CRM & Application Optimization Engine")
        environment: str = os.getenv("ENVIRONMENT", "development")
        debug: bool = os.getenv("DEBUG", "true").lower() == "true"

        database_url: str = os.getenv(
            "DATABASE_URL", "postgresql+asyncpg://jobcrm:jobcrm_dev_password@localhost:5432/jobcrm_db"
        )
        alembic_database_url: str = os.getenv(
            "ALEMBIC_DATABASE_URL", "postgresql+psycopg://jobcrm:jobcrm_dev_password@localhost:5432/jobcrm_db"
        )

        jwt_secret_key: str = os.getenv("JWT_SECRET_KEY", "dev-secret-change-me-in-production-min-32-chars")
        jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
        access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

        allowed_origins: str = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")

        openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
        openai_model: str = os.getenv("OPENAI_MODEL", "gpt-6-luna")

        @property
        def cors_origins(self) -> list[str]:
            return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

settings = Settings()