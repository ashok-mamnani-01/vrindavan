"""Application configuration loaded from environment variables."""
from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_ROOT_ENV), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    SITE_URL: str = "http://localhost:8080"
    SECRET_KEY: str = "dev-secret"
    TZ: str = "Asia/Kolkata"
    APP_ENV: str = "development"
    SERVE_STATIC: bool = True

    # Rules
    MAX_NIGHTS: int = 2
    ADVANCE_DAYS: int = 90
    MAX_GUESTS: int = 12
    PENDING_BLOCKS: bool = True
    PENDING_EXPIRY_HOURS: int = 48
    REMINDER_HOURS: int = 24
    MAX_PENDING_PER_EMAIL: int = 1
    CHECKIN_TIME: str = "12:00"
    CHECKOUT_TIME: str = "11:00"

    # Database
    DATABASE_URL: str = "sqlite:///./data/app.db"

    # Email
    EMAIL_MODE: str = "test"
    TEST_RECIPIENT: str = "ashok.mamnani01@gmail.com"
    OWNER_EMAIL: str = "chintankatira@gmail.com"
    FROM_NAME: str = "74 Vrindavan Bookings"
    FROM_EMAIL: str = ""
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = "sender@example.com"
    SMTP_PASSWORD: str = "x"
    SMTP_TIMEOUT: int = 15
    SMTP_ATTEMPTS: int = 3
    BREVO_API_KEY: str = ""

    # Admin & Property
    ADMIN_PASSWORD: str = "change-me"
    CRON_SECRET: str = "change-me"
    CARETAKER_WHATSAPP: str = ""
    CARETAKER_PHONE: str = ""
    PROPERTY_ADDRESS: str = "74, Vrindavan Farm House (exact address shared upon confirmation)"
    PROPERTY_MAP_URL: str = "https://maps.google.com/?q=Vrindavan+Farm+House"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
