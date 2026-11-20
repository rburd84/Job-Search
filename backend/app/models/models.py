from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON, Boolean, DateTime, Enum, ForeignKey, Numeric, String, \
    Text, Uuid
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from app.domain.enums import ApplicationStage, UserRole


def utc_now() -> datetime:
    return datetime.now(UTC)


class BaseModel(DeclarativeBase):
    pass


class User(BaseModel):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, values_callable=lambda e: [m.value for m in e], name="user_role_enum"),
        nullable=False,
        default=UserRole.SEEKER,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now,
                                                 onupdate=utc_now)

    resumes: Mapped[list["Resume"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    applications: Mapped[list["JobApplication"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class Resume(BaseModel):
    __tablename__ = "resumes"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
                                          nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    raw_text: Mapped[str] = mapped_column(Text, nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now,
                                                 nullable=False)

    user: Mapped["User"] = relationship(back_populates="resumes")


class Company(BaseModel):
    __tablename__ = "companies"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(180), nullable=False, index=True)
    normalized_name: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    location: Mapped[str | None] = mapped_column(String(150), nullable=True)
    domain_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    industry: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now,
                                                 nullable=False)

    applications: Mapped[list["JobApplication"]] = relationship(back_populates="company")
    research: Mapped[list["CompanyResearch"]] = relationship(back_populates="company", uselist=False,
                                                             cascade="all, delete-orphan")


class JobApplication(BaseModel):
    __tablename__ = "job_applications"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
                                          nullable=False, index=True)
    company_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("companies.id", ondelete="RESTRICT"),
                                             nullable=False)
    job_title: Mapped[str] = mapped_column(String(200), nullable=False)
    location: Mapped[str | None] = mapped_column(String(150), nullable=True)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    stage: Mapped[ApplicationStage] = mapped_column(
        Enum(ApplicationStage, values_callable=lambda e: [m.value for m in e], name="application_stage_enum"),
        nullable=False,
        default=ApplicationStage.WISHLIST,
        index=True,
    )
    match_score: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    applied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now,
                                                 nullable=False)
    user: Mapped["User"] = relationship(back_populates="applications")
    company: Mapped["Company"] = relationship(back_populates="applications")
    stage_history: Mapped[list["ApplicationStageHistory"]] = relationship(
        back_populates="application", cascade="all, delete-orphan", order_by="ApplicationStageHistory.changed_at"
    )
    artifacts: Mapped[list["Optimization"]] = relationship(
        "Optimization",
        back_populates="application",
        cascade="all, delete-orphan"
    )


class ApplicationStageHistory(BaseModel):
    __tablename__ = "application_stage_history"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    application_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_stage: Mapped[ApplicationStage | None] = mapped_column(
        Enum(ApplicationStage, values_callable=lambda e: [m.value for m in e], name="application_stage_enum"),
        nullable=True,
    )
    to_stage: Mapped[ApplicationStage | None] = mapped_column(
        Enum(ApplicationStage, values_callable=lambda e: [m.value for m in e], name="application_stage_enum"),
        nullable=True,
    )
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    application: Mapped["JobApplication"] = relationship(back_populates="stage_history")


class CompanyResearch(BaseModel):
    __tablename__ = "company_research"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    news_summary: Mapped[str] = mapped_column(Text, nullable=False)
    prep_questions: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now,
                                                 nullable=False)

    company: Mapped["Company"] = relationship(back_populates="research")


class Optimization(BaseModel):
    __tablename__ = "optimization"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    application_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("job_applications.id", ondelete="CASCADE"), nullable=False, index=True
    )
    resume_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False
    )
    missing_keywords: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    buzzword_flags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    tailored_bullets: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    cover_letter_draft: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    application: Mapped["JobApplication"] = relationship(
        "JobApplication",
        back_populates="artifacts"
    )
