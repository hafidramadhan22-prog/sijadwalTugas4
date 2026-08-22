from functools import lru_cache

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "SiTa API"
    environment: str = "development"
    database_url: str = "sqlite:///./sita.db"
    allowed_origins: str = "http://localhost:5173"
    public_web_url: str = "http://localhost:5173"
    session_cookie_name: str = "sita_session"
    session_hours: int = 168
    cookie_secure: bool = False
    allow_demo_login: bool = True

    telegram_bot_token: str = Field(
        default="",
        validation_alias=AliasChoices("SITA_TELEGRAM_BOT_TOKEN", "TELEGRAM_BOT_TOKEN"),
    )
    telegram_bot_username: str = "sita_chatbot"
    telegram_webhook_secret: str = ""
    telegram_link_minutes: int = 10
    telegram_login_minutes: int = 5
    telegram_login_max_attempts: int = 5

    mcp_actor_email: str = "dosen.demo@telkomuniversity.ac.id"
    mcp_actor_token: str = ""
    mcp_allow_static_actor: bool = False
    mcp_transport: str = "stdio"
    mcp_host: str = "127.0.0.1"
    mcp_port: int = 8001
    hermes_service_token: str = ""
    hermes_actor_minutes: int = 15

    google_client_id: str = Field(default="", validation_alias=AliasChoices("SITA_GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_ID"))
    google_client_secret: str = Field(default="", validation_alias=AliasChoices("SITA_GOOGLE_CLIENT_SECRET", "GOOGLE_CLIENT_SECRET"))
    google_redirect_uri: str = "http://localhost:8000/integrations/calendar/google/callback"
    fernet_key: str = Field(default="", validation_alias=AliasChoices("SITA_FERNET_KEY", "FERNET_KEY"))
    microsoft_client_id: str = Field(default="", validation_alias=AliasChoices("SITA_MICROSOFT_CLIENT_ID", "MS_CLIENT_ID"))
    microsoft_client_secret: str = Field(default="", validation_alias=AliasChoices("SITA_MICROSOFT_CLIENT_SECRET", "MS_CLIENT_SECRET"))
    microsoft_tenant_id: str = "organizations"
    microsoft_redirect_uri: str = "http://localhost:8000/integrations/calendar/microsoft/callback"

    google_sheets_spreadsheet_id: str = ""
    google_sheets_sync_enabled: bool = False
    google_sheets_sync_interval_seconds: int = 300
    google_sheets_timeout_seconds: float = 20.0
    google_sheets_authoritative_lecturers: bool = False

    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_prefix="SITA_",
        extra="ignore",
        populate_by_name=True,
    )

    @property
    def sqlalchemy_url(self) -> str:
        if self.database_url.startswith("postgresql://"):
            return self.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
        return self.database_url

    @property
    def cors_origins(self) -> list[str]:
        return [value.strip() for value in self.allowed_origins.split(",") if value.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
