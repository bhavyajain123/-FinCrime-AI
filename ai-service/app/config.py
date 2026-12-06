
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        extra="ignore"
    )

    APP_NAME: str = "Financial Crime Detection AI"
    API_VERSION: str = "v1"

    MODEL_DIR: Path = BASE_DIR / "artifacts"
    DATA_DIR: Path = BASE_DIR / "data"

    FRAUD_THRESHOLD: float = 0.70
    ANOMALY_THRESHOLD: float = 0.75
    AML_THRESHOLD: float = 0.80

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"


settings = Settings()
