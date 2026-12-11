from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ResumeCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    raw_text: str = Field(min_length=20)
    is_primary: bool = True


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    raw_text: str
    is_primary: bool
    created_at: datetime
    updated_at: datetime


class ResumeUpdateRequest(BaseModel):
    title: str | None = None
    raw_text: str | None = None
    is_primary: bool | None = None
