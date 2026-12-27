from pydantic_settings import BaseSettings
from typing import List
import json

class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://chronos:chronos_secret@localhost:5432/chronos_db"
    SYNC_DATABASE_URL: str = "postgresql://chronos:chronos_secret@localhost:5432/chronos_db"
    REDIS_URL: str = "redis://localhost:6379"
    SECRET_KEY: str = "chronos-super-secret-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    DEFAULT_USER_ID: str = "00000000-0000-0000-0000-000000000001"
    CORS_ORIGINS: str = '["http://localhost:3000","http://127.0.0.1:3000"]'

    @property
    def cors_origins_list(self) -> List[str]:
        return json.loads(self.CORS_ORIGINS)

    class Config:
        env_file = ".env"

settings = Settings()
