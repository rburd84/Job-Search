import csv
import io
import re
from collections import Counter
from datetime import UTC, datetime
from typing import Any

from app.domain.base import BaseEntity
from app.domain.entities import (
    Company, CompanyResearch, JobApplication, Resume, OptimizationArtifact
)
from app.domain.enums import ApplicationStage
from app.services.base import BaseOptimizationService


class KeywordAuditService(BaseOptimizationService):
    DEFAULT_STOPWORDS: set[str] = {
        # --- Standard English Stop Words & Pronouns ---
        "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
        "aren't", "as", "at", "be", "because", "been", "before", "being", "below", "between", "both",
        "but", "by", "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does", "doesn't",
        "doing", "don't", "down", "during", "each", "few", "for", "from", "further", "had", "hadn't",
        "has", "hasn't", "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her", "here",
        "here's", "hers", "herself", "him", "himself", "his", "how", "how's", "i", "i'd", "i'll", "i'm",
        "i've", "if", "in", "into", "is", "isn't", "it", "it's", "its", "itself", "let's", "me", "more",
        "most", "mustn't", "my", "myself", "no", "nor", "not", "of", "off", "on", "once", "only", "or",
        "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same", "shan't", "she",
        "she'd", "she'll", "she's", "should", "shouldn't", "so", "some", "such", "than", "that", "that's",
        "the", "their", "theirs", "them", "themselves", "then", "there", "there's", "these", "they",
        "they'd", "they'll", "they're", "they've", "this", "those", "through", "to", "too", "under",
        "until", "up", "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've", "were", "weren't",
        "what", "what's", "when", "when's", "where", "where's", "which", "while", "who", "who's", "whom",
        "why", "why's", "with", "won't", "would", "wouldn't", "you", "you'd", "you'll", "you're", "you've",
        "your", "yours", "yourself", "yourselves", "will", "shall",

        # --- Generic Resume & Job Description Noise ---
        "experience", "experiences", "work", "worked", "working", "years", "year", "role", "roles",
        "team", "teams", "skills", "skill", "ability", "abilities", "responsibilities", "responsibility",
        "requirements", "requirement", "candidate", "candidates", "position", "positions", "job", "jobs",
        "opportunity", "opportunities", "qualifications", "qualified", "preferred", "minimum", "required",
        "plus", "must", "needed", "level", "levels", "description", "summary", "overview", "field", "fields",
        "environment", "environments", "industry", "industries", "hands-on", "prior", "proven", "track",
        "record", "background", "seeking", "looking", "include", "including", "includes", "related",
        "relevant", "strong", "understanding", "knowledge", "familiarity", "expertise", "proficient",
        "proficiency", "degree", "bachelor", "bachelor's", "master", "master's", "phd", "computer",
        "science", "equivalent", "location", "remote", "hybrid", "onsite", "salary", "benefits",

        # --- High-Frequency Tech Description Fluff & Boilerplate ---
        "building", "build", "develop", "developing", "developer", "development", "engineer", "engineering",
        "help", "helping", "drive", "driving", "deliver", "delivering", "delivered", "create", "creating",
        "support", "supporting", "maintain", "maintaining", "workplace", "company", "organization", "culture",
        "mission", "vision", "join", "growing", "exciting", "world", "class", "high", "impact", "daily",
        "basis", "solutions", "solution", "practices", "best", "processes", "process", "various", "across",
        "using", "used", "make", "made", "collaborate", "collaborating", "cross-functional", "stakeholders",
        "partners", "end-to-end", "well", "new", "great", "excellent", "good", "ensure", "ensuring",
        "success", "successful", "key", "core", "focus", "focused", "scale", "scaling", "large",
        "equal", "opportunity", "employer", "race", "color", "religion", "sex", "orientation", "gender",
        "identity", "national", "origin", "disability", "veteran", "status", "affirmative", "action"
    }
    DEFAULT_BUZZWORD: set[str] = {
        # --- Tech Stereotypes & Titles ---
        "rockstar", "ninja", "guru", "wizard", "hacker", "10x", "unicorn", "evangelist", "code monkey",

        # --- Corporate & Startup Jargon ---
        "synergy", "synergies", "paradigm", "paradigm shift", "disruptor", "disruptive", "disrupt",
        "thought leader", "game changer", "move the needle", "wheelhouse", "low-hanging fruit",
        "boil the ocean", "circle back", "touch base", "deep dive", "bandwidth", "bleeding-edge",
        "cutting-edge", "next-gen", "secret sauce", "core competency", "value-add", "north star",

        # --- Vague Self-Descriptions & Cliches (ATS Flags) ---
        "hard worker", "go-getter", "self-starter", "team player", "people person", "quick learner",
        "detail-oriented", "results-driven", "results-oriented", "dynamic", "passionate", "enthusiastic",
        "think outside the box", "out of the box", "wear many hats", "highly motivated", "problem solver",
        "fast-paced", "hit the ground running", "work ethic", "strategic thinker", "punctual"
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

    @classmethod
    def calculate_pipeline_metrics(cls, applications: list[JobApplication]) -> dict[str, float | int]:
        if not applications:
            return {
                "total_applications": 0,
                "wishlist_count": 0,
                "applied_count": 0,
                "interviewing_count": 0,
                "offer_count": 0,
                "rejected_count": 0,
                "interview_conversion_rate": 0.0,
                "avg_match_score": 0.0,
            }

        counts = {
            "wishlist_count": sum(1 for a in applications if a.stage.value == "Wishlist"),
            "applied_count": sum(1 for a in applications if a.stage.value == "Applied"),
            "interviewing_count": sum(1 for a in applications if a.stage.value == "Interviewing"),
            "offer_count": sum(1 for a in applications if a.stage.value == "Offer"),
            "rejected_count": sum(1 for a in applications if a.stage.value == "Rejected"),
        }

        # applications reaching interview or offer stage
        progressed = counts["interviewing_count"] + counts["offer_count"]
        # total submitted
        submitted = (
            counts["applied_count"]
            + counts["interviewing_count"]
            + counts["offer_count"]
            + counts["rejected_count"]
        )

        conversion_rate = round((progressed / submitted * 100), 1) if submitted > 0 else 0.0

        # average match score
        scores = [a.match_score for a in applications if a.match_score is not None]
        avg_score = round(sum(scores) / len(scores), 1) if scores else 0.0

        return {
            "total_applications": len(applications),
            **counts,
            "interview_conversion_rate": conversion_rate,
            "avg_match_score": avg_score,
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


class OptimizationEngine:
    def __init__(self) -> None:
        self.keyword_service = KeywordAuditService()
        self.tailor_service = AITailorService()

    def analyze(self, application: JobApplication, resume: Resume) -> tuple[float, OptimizationArtifact]:
        audit_resume = self.keyword_service.execute(application, resume)
        tailor_resume = self.tailor_service.execute(application, resume)

        audit_data = audit_resume.get("data", audit_resume)
        tailor_data = tailor_resume.get("data", tailor_resume) if isinstance(tailor_resume, dict) else {}

        score = float(audit_data.get("match_score", 0.0))

        missing_keywords = list(audit_data.get("missing_keywords", []))
        buzzword_flags = list(audit_data.get("buzzword_flags", []))

        tailored_bullets = list(tailor_data.get("tailored_bullets", []))
        cover_letter_draft = str(tailor_data.get("cover_letter_draft", ""))

        # score = float(audit_resume["match_score"])
        artifact = OptimizationArtifact(
            application_id=application.get_id(),
            resume_id=resume.get_id(),
            missing_keywords=missing_keywords,
            buzzword_flags=buzzword_flags,
            tailored_bullets=tailored_bullets,
            cover_letter_draft=cover_letter_draft,
        )
        return score, artifact
