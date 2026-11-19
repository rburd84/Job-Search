import csv
import io
import re
from collections import Counter
from datetime import UTC, datetime
from typing import Any

from app.domain.base import BaseEntity
from app.domain.entities import (
    Company, CompanyResearch, JobApplication, Resume
)
from app.domain.enums import ApplicationStage
from app.services.base import BaseOptimizationService


class KeywordAuditService(BaseOptimizationService):
    DEFAULT_STOPWORDS = {
        "and", "the", "for", "with", "that", "this", "from", "are", "was", "will",
        "your", "our", "you", "have", "has", "can", "all", "not", "but", "into",
        "about", "more", "than", "other", "such", "their", "they", "who", "what",
        "when", "where", "which", "while", "also", "been", "being", "work", "team",
        "role", "experience", "years", "ability", "skills", "required", "preferred",
    }
    DEFAULT_BUZZWORD = {
        "synergy", "rockstar", "ninja", "guru", "hardworking", "self-starter",
        "detail-oriented", "team player", "go-getter", "passionate",
    }

    def __init__(self, timeout_sec: int = 5) -> None:
        super().__init__(service_name="KeywordAuditService", timeout_sec=timeout_sec)
        self._stopwords: set[str] = set(self.DEFAULT_STOPWORDS)
        self._buzzwords: set[str] = set(self.DEFAULT_BUZZWORD)

    def _extract_keywords(self, text: str) -> Counter[str]:
        tokens = re.findall(r"[a-zA-Z][a-zA-Z0-9\+\#\.]{1,}", text.lower())
        filtered = [tok for tok in tokens if tok not in self._stopwords and len(tok) >= 2]
        return Counter(filtered)

    def execute(self, application: JobApplication, resume: Resume | None = None) -> dict[str, Any]:
        if not self.validate_input(application) or resume is None or not resume.validate():
            raise ValueError("Valid JobApplication and Resume are required for keyword audit.")

        job_counts = self._extract_keywords(application.description)
        resume_tokens = set(resume.get_clean_tokens())

        top_job_terms = [term for term, _ in job_counts.most_common(20)]
        matched = [term for term in top_job_terms if term in resume_tokens]
        missing = [term for term in top_job_terms if term not in resume_tokens]

        lower_resume = resume.raw_text.lower()
        buzzword_flags = [bw for bw in sorted(self._buzzwords) if bw in lower_resume]
        match_score = round((len(matched) / len(top_job_terms)) * 100.0, 2) if top_job_terms else 0.0

        return self._format_result(
            {
                "match_score": match_score,
                "matched_keywords": matched,
                "missing_keywords": missing[:10],
                "buzzword_flags": buzzword_flags,
            }
        )


class AITailorService(BaseOptimizationService):
    """Generate tailored resume bullet points and cover letter drafts"""
    def __init__(self, model_name: str = "gpt-6-luna", api_key: str = "", timeout_sec: int = 20) -> None:
        super().__init__(service_name="AITailorService", timeout_sec=timeout_sec)
        self._model_name: str = model_name
        self._api_key: str = api_key

    def _build_structured_schema(self) -> dict[str, Any]:
        return {
            "type": "object",
            "properties": {
                "tailored_bullets": {"type": "array", "items": {"type": "string"}},
                "cover_letter_draft": {"type": "string"},
            },
            "required": ["tailored_bullets", "cover_letter_draft"],
            "additionalProperties": False,
        }

    def execute(self, application: JobApplication, resume: Resume | None = None) -> dict[str, Any]:
        if not self.validate_input(application) or resume is None:
            raise ValueError("Valid JobApplication and Resume are required for keyword audit.")

        return self._format_result(
            {
                "model": self._model_name,
                "schema": self._build_structured_schema(),
                "tailored_bullets": [
                    f"Aligned experience from '{resume.title}' to target role '{application.job_title}'.",
                ],
                "cover_letter_draft": f"Dear Hiring Team at {application.company_name or 'your organization'}, ...",
            }
        )


class ResearchWorkerService(BaseOptimizationService):
    """Creates interview prep cheat sheets"""
    def __init__(self, cache_ttl_days: int = 7, timeout_sec: int = 15) -> None:
        super().__init__(service_name="ResearchWorkerService", timeout_sec=timeout_sec)
        self._cache_ttl_days: int = cache_ttl_days

    def trigger_on_interview(self, company: Company) -> CompanyResearch:
        return CompanyResearch(
            company_id=company.get_id(),
            news_summary=f"Interview dossier initialized for {company.get_display_name()}.",
            prep_questions=[
                f"What engineering priorities is {company.name} focusing on this year?",
                "How does the team evaluate code quality, testing, and deployment reliability?",
            ]
        )

    def execute(self, application: JobApplication, resume: Resume | None = None) -> dict[str, Any]:
        company = Company(name=application.company_name or "Target Employer")
        company_research = self.trigger_on_interview(company)
        return self._format_result(company_research.to_report_row())


class ReportExporter:
    """Build titled, timestamped CSV reports."""
    def __init__(self, report_title: str = "Job Search CRM Application Progress Report") -> None:
        self._report_title: str = report_title

    @staticmethod
    def compute_conversion_metrics(applications: list[JobApplication]) -> dict[str, float | int]:
        total = len(applications)
        applied_or_later = sum(
            1
            for app in applications
            if app.stage in {ApplicationStage.APPLIED, ApplicationStage.INTERVIEWING, ApplicationStage.OFFER}
        )
        interviewing_or_offer = sum(
            1
            for app in applications
            if app.stage in {ApplicationStage.INTERVIEWING, ApplicationStage.OFFER}
        )
        conversion_rate = round((interviewing_or_offer / total) * 100.0, 2) if total > 0 else 0.0
        return {
            "total_saved": total,
            "active_applied": applied_or_later,
            "interviewing_count": interviewing_or_offer,
            "conversion_rate_pct": conversion_rate,
        }

    def generate_report(self, entities: list[BaseEntity]) -> bytes:
        timestamp = datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S UTC")
        buffer = io.StringIO()
        writer = csv.writer(buffer)

        # Report title and date-time stamp
        writer.writerow([self._report_title])
        writer.writerow([f"Generated At: {timestamp}", f"Total Records: {len(entities)}"])
        writer.writerow([])

        if entities:
            rows = [entity.to_report_row() for entity in entities]
            headers = list(rows[0].keys())
            writer.writerow(headers)
            for row in rows:
                writer.writerow([row.get(col, "") for col in headers])
        else:
            writer.writerow(["No matching records found."])

        return buffer.getvalue().encode("utf-8")
















