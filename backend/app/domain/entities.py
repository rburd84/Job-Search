import re
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from app.core.security import hash_password, verify_password
from app.domain.base import BaseEntity
from app.domain.enums import (
    ALLOWED_STAGE_TRANSITIONS, ApplicationStage, UserRole
)

class InvalidStageTransitionError(ValueError):
    """Raised when an invalid stage transition occurs."""


class User(BaseEntity):
    def __init__(
            self,
            email: str,
            full_name: str,
            role: UserRole = UserRole.SEEKER,
            password_hash: str | None = None,
            raw_password: str | None = None,
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._email: str = email.strip().lower()
        self._full_name: str = full_name.strip().lower()
        self._role: UserRole = role
        self._password_hash: str = ""
        if password_hash:
            self._password_hash = password_hash
        elif raw_password:
            self.set_password(raw_password)

    @property
    def email(self) -> str:
        return self._email

    @property
    def full_name(self) -> str:
        return self._full_name

    @property
    def role(self) -> UserRole:
        return self._role

    @property
    def password_hash(self) -> str:
        return self._password_hash

    def set_password(self, raw_password: str) -> None:
        self._password_hash = hash_password(raw_password)
        self._touch()

    def verify_password(self, raw_password: str) -> bool:
        return verify_password(raw_password, self._password_hash)

    def validate(self) -> bool:
        return bool(
            re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", self._email)
            and self._full_name
            and self._password_hash
        )

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Entity": "User",
            "ID": str(self._id),
            "Full Name": self._full_name,
            "Email": self._email,
            "Role": self._role.value,
            "Created At": self._created_at.isoformat(),
        }


class Resume(BaseEntity):
    def __init__(
            self,
            user_id: UUID,
            title: str,
            raw_text: str,
            is_primary: bool = False,
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._user_id: UUID = user_id
        self._title: str = title.strip()
        self._raw_text: str = raw_text.strip()
        self._is_primary: bool = is_primary

    @property
    def user_id(self) -> UUID:
        return self._user_id

    @property
    def title(self) -> str:
        return self._title

    @property
    def raw_text(self) -> str:
        return self._raw_text

    @property
    def is_primary(self) -> bool:
        return self._is_primary

    def set_as_primary(self, flag: bool = True) -> None:
        self._is_primary = flag
        self._touch()

    def get_clean_tokens(self) -> list[str]:
        return re.findall(r"[a-zA-Z0-9\+\#\.]{2,}", self._raw_text.lower())

    def validate(self) -> bool:
        return bool(self._title and len(self._raw_text) >= 20)

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Entity": "Resume",
            "ID": str(self._id),
            "Title": self._title,
            "Primary": "Yes" if self._is_primary else "No",
            "Token Count": len(self.get_clean_tokens()),
            "Updated At": self._created_at.isoformat(),
        }


class Company(BaseEntity):
    def __init__(
            self,
            name: str,
            location: str = "",
            domain_url: str = "",
            industry: str = "",
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._name: str = name.strip()
        self._location: str = location.strip()
        self._domain_url: str = domain_url.strip()
        self._industry: str = industry.strip()

    @property
    def name(self) -> str:
        return self._name

    @property
    def normalized_name(self) -> str:
        return re.sub(r"\s+", " ", self._name.lower()).strip()

    @property
    def location(self) -> str:
        return self._location

    @property
    def domain_url(self) -> str:
        return self._domain_url

    @property
    def industry(self) -> str:
        return self._industry

    def get_display_name(self) -> str:
        return f"{self._name} ({self._location})" if self._location else self._name

    def update_profile(self, location: str | None = None, domain_url: str | None = None, industry: str | None = None) -> None:
        if location is not None:
            self._location: str = location.strip()
        if domain_url is not None:
            self._domain_url: str = domain_url.strip()
        if industry is not None:
            self._industry: str = industry.strip()
        self._touch()

    def validate(self) -> bool:
        return bool(self._name)

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Entity": "Company",
            "ID": str(self._id),
            "Company Name": self._name,
            "Location": self._location or "N/A",
            "Industry": self._industry or "N/A",
            "Domain": self._domain_url or "N/A",
        }


class ApplicationStageHistory(BaseEntity):
    def __init__(
            self,
            application_id: UUID,
            from_stage: ApplicationStage | None,
            to_stage: ApplicationStage,
            changed_at: datetime | None = None,
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._application_id: UUID = application_id
        self._from_stage: ApplicationStage | None = from_stage
        self._to_stage: ApplicationStage = to_stage
        self._changed_at: datetime = changed_at or datetime.now(UTC)

    @property
    def application_id(self) -> UUID:
        return self._application_id

    @property
    def from_stage(self) -> ApplicationStage | None:
        return self._from_stage

    @property
    def to_stage(self) -> ApplicationStage:
        return self._to_stage

    @property
    def changed_at(self) -> datetime:
        return self._changed_at

    def get_duration_days(self, until: datetime | None = None) -> float:
        end_time = until or datetime.now(UTC)
        delta = end_time - self._changed_at
        return round(max(delta.total_seconds(), 0.0) / 86400.0, 2)

    def validate(self) -> bool:
        return self._from_stage != self._to_stage

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Entity": "StageHistory",
            "Application ID": str(self.application_id),
            "From Stage": self._from_stage.value if self._from_stage else "Initial",
            "To Stage": self._to_stage.value,
            "Changed At": self._changed_at.isoformat(),
        }


class JobApplication(BaseEntity):
    def __init__(
            self,
            user_id: UUID,
            company_id: UUID,
            job_title: str,
            description: str,
            stage: ApplicationStage = ApplicationStage.WISHLIST,
            location: str = "",
            source_url: str = "",
            match_score: float | None = None,
            notes: str = "",
            company_name: str = "",
            applied_at: datetime | None = None,
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._user_id: UUID = user_id
        self._company_id: UUID = company_id
        self._company_name: str = company_name.strip()
        self._job_title: str = job_title.strip()
        self._description: str = description.strip()
        self._stage: ApplicationStage = stage
        self._location: str = location.strip()
        self._source_url: str = source_url.strip()
        self._match_score: float | None = match_score
        self._notes: str = notes.strip()
        self._applied_at: datetime | None = applied_at

    @property
    def user_id(self) -> UUID:
        return self._user_id

    @property
    def company_id(self) -> UUID:
        return self._company_id

    @property
    def company_name(self) -> str:
        return self._company_name

    @property
    def job_title(self) -> str:
        return self._job_title

    @property
    def description(self) -> str:
        return self._description

    @property
    def stage(self) -> ApplicationStage:
        return self._stage

    @property
    def location(self) -> str:
        return self._location

    @property
    def source_url(self) -> str:
        return self._source_url

    @property
    def match_score(self) -> float | None:
        return self._match_score

    @property
    def notes(self) -> str:
        return self._notes

    @property
    def applied_at(self) -> datetime | None:
        return self._applied_at

    def can_transition(self, next_stage: ApplicationStage) -> bool:
        if next_stage == self._stage:
            return True
        return next_stage in ALLOWED_STAGE_TRANSITIONS.get(self._stage, set())

    def transition_stage(self, next_stage: ApplicationStage) -> ApplicationStageHistory | None:
        if next_stage == self._stage:
            return None
        if not self.can_transition(next_stage):
            raise InvalidStageTransitionError(
                f"Cannot transition from '{self._stage.value}' directly to '{next_stage.value}'."
            )
        previous = self._stage
        self._stage = next_stage
        if next_stage == ApplicationStage.APPLIED and self._applied_at is None:
            self._applied_at = datetime.now(UTC)
        self._touch()
        return ApplicationStageHistory(
            application_id=self._id,
            from_stage=previous,
            to_stage=next_stage,
        )

    def set_match_score(self, score: float) -> None:
        if not 0.0 <= score <= 100.0:
            raise ValueError("Match score must be between 0 and 100.")
        self._match_score = round(score, 2)
        self._touch()

    def validate(self) -> bool:
        return bool(self._job_title and len(self._description) >= 10)

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Job Title": self._job_title,
            "Company": self._company_name or str(self._company_id),
            "Location": self._location or "N/A",
            "Stage": self._stage.value,
            "Match %": f"{self._match_score:.1f}%" if self._match_score is not None else "Pending",
            "Applied Date": self._applied_at.strftime("%Y-%m-%d") if self._applied_at else "Not Applied",
            "Saved Date": self._created_at.strftime("%Y-%m-%d %H:%M UTC"),
            "Source URL": self._source_url or "Manual Entry",
        }


class CompanyResearch(BaseEntity):
    def __init__(
            self,
            company_id: UUID,
            news_summary: str,
            prep_questions: list[str] | None = None,
            fetched_at: datetime | None = None,
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._company_id: UUID = company_id
        self._news_summary: str = news_summary.strip()
        self._prep_questions: list[str] = prep_questions or []
        self._fetched_at: datetime = fetched_at or datetime.now(UTC)

    @property
    def company_id(self) -> UUID:
        return self._company_id

    @property
    def news_summary(self) -> str:
        return self._news_summary

    @property
    def prep_questions(self) -> list[str]:
        return list(self._prep_questions)

    def is_stale(self, ttl_days: int = 7) -> bool:
        return datetime.now(UTC) - self._fetched_at > timedelta(days=ttl_days)

    def validate(self) -> bool:
        return bool(self._news_summary)

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Entity": "CompanyDossier",
            "Company ID": str(self._company_id),
            "Summary Preview": self._news_summary[:100],
            "Questions Count": len(self._prep_questions),
            "Fetched At": self._fetched_at.isoformat(),
        }


class OptimizationArtifact(BaseEntity):
    def __init__(
            self,
            application_id: UUID,
            resume_id: UUID,
            missing_keywords: list[str] | None = None,
            buzzword_flags: list[str] | None = None,
            tailored_bullets: list[str] | None = None,
            cover_letter_draft: str | None = None,
            **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._application_id: UUID = application_id
        self._resume_id: UUID = resume_id
        self._missing_keywords: list[str] = list(missing_keywords or [])
        self._buzzword_flags: list[str] = list(buzzword_flags or [])
        self._tailored_bullets: list[str] = list(tailored_bullets or [])
        self._cover_letter_draft: str | None = cover_letter_draft

    @property
    def application_id(self) -> UUID:
        return self._application_id

    @property
    def resume_id(self) -> UUID:
        return self._resume_id

    @property
    def missing_keywords(self) -> list[str]:
        return list(self._missing_keywords)

    @property
    def buzzword_flags(self) -> list[str]:
        return list(self._buzzword_flags)

    @property
    def tailored_bullets(self) -> list[str]:
        return list(self._tailored_bullets)

    @property
    def cover_letter_draft(self) -> str | None:
        return self._cover_letter_draft

    def validate(self) -> bool:
        return bool(self._application_id and self._resume_id)

    def to_report_row(self) -> dict[str, Any]:
        return {
            "Entity": "OptimizationArtifact",
            "ID": str(self._id),
            "Application ID": str(self._application_id),
            "Resume ID": str(self._resume_id),
            "Missing Keywords Count": len(self._missing_keywords),
            "Buzzwords Count": len(self._buzzword_flags),
            "Created At": self._created_at.isoformat(),
        }























