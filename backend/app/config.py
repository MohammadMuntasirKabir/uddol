from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Uddol API"
    environment: str = "development"
    frontend_origins: str = "http://localhost:3200,http://127.0.0.1:3200"

    # flybookingbd / FarhanTrip upstream
    flybooking_mode: str = "live"
    flybooking_api_base: str = "https://api.flybookingbd.com/v1"
    flybooking_timeout_s: float = 20.0
    flybooking_connect_timeout_s: float = 5.0
    flybooking_register_path: str = "/register"
    flybooking_verify_otp_path: str = "/register/register_otp_verify"
    flybooking_login_path: str = ""

    # OTP attempt guard (in-process, soft state)
    otp_max_attempts: int = 5

    # In-memory rate limits for the auth routes
    rate_limit_enabled: bool = True
    rl_register_ip_per_hour: int = 5
    rl_register_email_per_hour: int = 3
    rl_verify_email_per_hour: int = 10
    rl_verify_ip_per_10min: int = 20
    rl_login_ip_per_15min: int = 10
    rl_login_email_per_15min: int = 10

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.frontend_origins.split(",") if o.strip()]

    @property
    def mode(self) -> str:
        mode = self.flybooking_mode.strip().lower()
        return mode if mode in {"live", "mock"} else "live"


@lru_cache
def get_settings() -> Settings:
    return Settings()
