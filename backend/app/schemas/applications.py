from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.domain.enums import ApplicationStage


class ApplicationCreateRequest(BaseModel):
    job_title: str = Field(min_length=2, max_length=200, description="Job title, e.g.'Senior Python Engineer'")
    company_name: str = Field(min_length=1, max_length=180, description="Company name, e.g.'Stripe'")
    location: str = Field(default="", max_length=150, description="e.g. 'Remote, US' or 'Austin, TX'")
    source_url: str = Field(default="", max_length=2000, description="URL where job was found")
    description: str = Field(min_length=10, description="Full job description text used for keyword audits")
    stage: ApplicationStage = ApplicationStage.WISHLIST
    notes: str = Field(default="", max_length=5000)


class ApplicationUpdateRequest(BaseModel):
    job_title: str | None = Field(default=None, min_length=2, max_length=200)
    location: str | None = Field(default=None, max_length=150)
    source_url: str | None = Field(default=None, max_length=2000)
    description: str | None = Field(default=None, max_length=10)
    stage: ApplicationStage | None = None
    notes: str | None = Field(default=None, max_length=5000)


class ApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    company_id: UUID
    company_name: str
    job_title: str
    location: str | None = None
    source_url: str | None = None
    description: str
    stage: ApplicationStage
    match_score: float | None = None
    notes: str | None = None
    applied_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ApplicationListResponse(BaseModel):
    total: int
    items: list[ApplicationResponse]
    metrics: dict[str, float | int]


class OptimizeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    application_id: UUID
    resume_id: UUID
    match_score: float
    missing_keywords: list[str]
    buzzword_flags: list[str]
    tailored_bullets: list[str]
    cover_letter_draft: str | None






















