from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="APP_", env_file=".env", extra="ignore")

    env: str = "dev"
    app_name: str = "orbital-backend"
    app_version: str = "0.1.0"
    protocol_version: str = "v1"

    replay_enabled: bool = True
    replay_dir: Path = Path(".replay")
    data_dir: Path = DEFAULT_REPO_ROOT / "data"
    output_dir: Path = DEFAULT_REPO_ROOT / "output"
    cors_allow_origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
