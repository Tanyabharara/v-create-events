from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    resend_api_key: str = ""
    notify_email: str = "tanyabharara2003@gmail.com"
    from_email: str = "V Create Events <onboarding@resend.dev>"
    allowed_origins: str = "null,http://localhost:5500,http://127.0.0.1:5500"
    database_url: str = "sqlite:///./vcreateevents.db"
    admin_token: str = ""
    jwt_secret: str = ""  # sign couple session tokens; required for /auth/* to work
    jwt_expire_days: int = 30

    @property
    def origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


settings = Settings()
