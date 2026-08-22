from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def camel(value: str) -> str:
    head, *tail = value.split("_")
    return head + "".join(part.title() for part in tail)


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=camel, populate_by_name=True, from_attributes=True)


class DemoLogin(Schema):
    email: str


class TelegramLoginChallengeAccess(Schema):
    challenge_id: str = Field(min_length=20, max_length=64)
    browser_token: str = Field(min_length=20, max_length=160)


class MeetingCreate(Schema):
    title: str = Field(min_length=3, max_length=180)
    agenda: str = Field(min_length=3, max_length=5000)
    date: date
    start_time: time
    end_time: time
    location: str = Field(min_length=2, max_length=255)
    participant_emails: list[str] = Field(default_factory=list)
    participants: list[dict[str, str]] = Field(default_factory=list)

    @field_validator("end_time")
    @classmethod
    def valid_time(cls, value: time, info):
        start = info.data.get("start_time")
        if start and value <= start:
            raise ValueError("Jam selesai harus setelah jam mulai.")
        if start:
            minutes = (datetime.combine(date.min, value) - datetime.combine(date.min, start)).total_seconds() / 60
            if minutes < 30 or minutes > 360:
                raise ValueError("Durasi meeting harus 30 menit sampai 6 jam.")
        return value


class MeetingResponse(Schema):
    response: Literal["accepted", "declined"]


class AvailabilityToggle(Schema):
    date: date
    start_time: time
    end_time: time

    @field_validator("end_time")
    @classmethod
    def valid_time(cls, value: time, info):
        start = info.data.get("start_time")
        if start and value <= start:
            raise ValueError("Jam selesai harus setelah jam mulai.")
        if start:
            minutes = (datetime.combine(date.min, value) - datetime.combine(date.min, start)).total_seconds() / 60
            if minutes < 30 or minutes > 360:
                raise ValueError("Durasi availability harus 30 menit sampai 6 jam.")
        return value


class UserStatusUpdate(Schema):
    active: bool


class TelegramConfirm(Schema):
    token: str = Field(min_length=20)
    confirmed: bool = True


class TelegramGoogleAuthorize(Schema):
    token: str = Field(min_length=20)


class HermesContextCreate(Schema):
    telegram_user_id: str = Field(min_length=1, max_length=64)
