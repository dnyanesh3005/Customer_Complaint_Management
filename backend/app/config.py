from pydantic_settings import BaseSettings
from typing import List
import json


class Settings(BaseSettings):
    GROQ_API_KEY: str = ""
    EXTRACTION_MODEL: str = "llama-3.1-8b-instant"
    CHAT_MODEL: str = "llama-3.3-70b-versatile"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/pharma_ccms"
    SECRET_KEY: str = "pharma-ccms-secret-key-change-in-production"
    ENVIRONMENT: str = "development"
    BACKEND_CORS_ORIGINS: str = '["http://localhost:5173","http://localhost:3000"]'

    @property
    def cors_origins(self) -> List[str]:
        try:
            return json.loads(self.BACKEND_CORS_ORIGINS)
        except Exception:
            return ["http://localhost:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
