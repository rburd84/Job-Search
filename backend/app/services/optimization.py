import csv
import io
import re

import json
import logging

from collections import Counter
from datetime import UTC, datetime
from typing import Any
from urllib import response

from app.domain.base import BaseEntity
from app.domain.entities import (
    Company, CompanyResearch, JobApplication, Resume, OptimizationArtifact
)
from app.domain.enums import ApplicationStage
from app.services.base import BaseOptimizationService

from openai import OpenAI, OpenAIError
from app.core.config import settings

logger = logging.getLogger(__name__)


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

    def __init__(
            self,
            model_name: str | None = None,
            api_key: str | None = None,
            timeout_sec: int = 30
    ) -> None:
        super().__init__(service_name="AITailorService", timeout_sec=timeout_sec)
        self._model_name: str = model_name or settings.openai_model
        self._api_key: str = api_key or settings.openai_api_key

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

    def _generate_with_llm(
            self, job_title: str, company: str, description: str, resume_text: str
    ) -> dict[str, Any]:
        client = OpenAI(api_key=self._api_key, timeout=self.timeout_sec)

        prompt = f"""You are an elite career strategist and ATS optimization expert.
Analyze the candidate's resume and the job description below.

COMPANY: {company}
ROLE: {job_title}
JOB DESCRIPTION:
{description}

CANDIDATE'S RESUME:
{resume_text}

Generate:
1. 3 to 4 strong, quantifiable resume bullet points tailored to this specific job description that naturally integrate technical requirements and keywords found in the job posting while reflecting the candidate's background.
2. A compelling, professional 3-paragraph cover letter tailored to {company} and the {job_title} position.
"""

        response = client.chat.completions.create(
            model=self._model_name,
            messages=[
                {
                    "role": "system",
                    "content": "You are an elite career strategist and ATS optimization expert assisting job seekers. Respond strictly in valid JSON matching the schema.",
                },
                {"role": "user", "content": prompt},
            ],
            max_completion_tokens=1500,
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": "tailored_application",
                    "strict": True,
                    "schema": {
                        "type": "object",
                        "properties": {
                            "tailored_bullets": {
                                "type": "array",
                                "items": {"type": "string"},
                                "description": "3-4 actionable, high-impact resume bullet points.",
                            },
                            "cover_letter_draft": {
                                "type": "string",
                                "description": "3-paragraph tailored cover letter."
                            },
                        },
                        "required": ["tailored_bullets", "cover_letter_draft"],
                        "additionalProperties": False,
                    },
                },
            },
        )
        content = response.choices[0].message.content or {}
        return json.loads(content)

    def _fallback_generation(self, application: JobApplication, resume: Resume) -> dict[str, Any]:
        """Deterministic keyword-based generation when no API key is present or on network error."""
        job_tokens = set(re.findall(r"[a-zA-Z0-9\+\#\.]{3,}", application.description.lower()))
        resume_tokens = set(resume.get_clean_tokens())
        missing = [t for t in list(job_tokens - resume_tokens)[:5] if len(t) > 3]

        keywords_phrase = ", ".join(missing[:3]) if missing else "scalable web architecture"

        return {
            "tailored_bullets": [
                f"Spearheaded implementation of {keywords_phrase} initiatives, improving system reliability across production environments.",
                f"Collaborated with engineering peers at target scale, aligning {application.job_title} deliverables with core business metrics.",
                f"Optimized application workflows and unit test coverage, reducing cycle time and deployment overhead.",
            ],
            "cover_letter_draft": (
                f"Dear Hiring Team at {application.company_name or 'your organization'},\n\n"
                f"I am writing to express my strong interest in the {application.job_title} position. "
                f"With a solid background in software engineering and hands-on experience in modern application "
                f"development, I am confident in my ability to immediately contribute to your team's engineering goals.\n\n"
                f"Reviewing your requirements, my technical skills and proactive problem-solving align closely with "
                f"the needs of this role. I look forward to discussing how my experience will add value to {application.company_name or 'your team'}.\n\n"
                f"Sincerely,\nCandidate"
            ),
        }

    def execute(self, application: JobApplication, resume: Resume | None = None) -> dict[str, Any]:
        if not self.validate_input(application) or resume is None or not resume.validate():
            raise ValueError("Valid JobApplication and Resume are required for tailoring.")


        if self._api_key:
            try:
                llm_output = self._generate_with_llm(
                    job_title=application.job_title,
                    company=application.company_name or "Target Employer",
                    description=application.description,
                    resume_text=resume.raw_text,
                )
                return self._format_result(
                    {
                        "model": self._model_name,
                        "tailored_bullets": llm_output.get("tailored_bullets", []),
                        "cover_letter_draft": llm_output.get("cover_letter_draft", ""),
                    }
                )
            except (OpenAIError, Exception) as exc:
                print(f"DEBUG AI TAILOR ERROR: {type(exc).__name__} -> {exc}")
                logger.warning("OpenAI API call failed; falling back to rule-based engine: %s", exc)


        fallback = self._fallback_generation(application, resume)

        return self._format_result(
            {
                "model": "rule-based-fallback",
                "tailored_bullets": fallback.get("tailored_bullets", []),
                "cover_letter_draft": fallback.get("cover_letter_draft", ""),
            }
        )


class ResearchWorkerService(BaseOptimizationService):
    """Creates interview prep cheat sheets"""

    def __init__(
            self,
            api_key: str | None = None,
            model_name: str | None = None,
            cache_ttl_days: int = 7,
            timeout_sec: int = 25) -> None:
        super().__init__(service_name="ResearchWorkerService", timeout_sec=timeout_sec)
        self._api_key = api_key
        self._model_name = model_name
        self._cache_ttl_days: int = cache_ttl_days

    def generate_interview_intel(self, company_name: str, job_title: str, description: str) -> dict[str, Any]:
        if self._api_key:
            try:
                client = OpenAI(api_key=self._api_key, timeout=self.timeout_sec)
                prompt = f"""You are an executive tech recruiter preparing a senior candidate for an interview.
Target Employer: {company_name}
Target Role: {job_title}
Job Posting Description:
{description[:3000]}

Provide:
1. news_summary: A 2-sentence strategic summary of the company's technical domain and focus.
2. talking_points: 3 strategic talking points the candidate should emphasize during technical interviews.
3. prep_questions: 4 insightful, high-yield questions for the candidate to ask the engineering hiring manager.
"""

                response = client.chat.completions.create(
                    model_name=self._model_name,
                    messages=[
                        {"role": "system", "content": "Respond strictly in valid JSON"},
                        {"role": "user", "content": prompt},
                    ],
                    max_completion_tokens=1500,
                    response_format={"type": "json_object"},
                )
                data = json.loads(response.choices[0].message.content)
                return {
                    "news_summary": data.get("news_summary", f"Strategic profile for {company_name}."),
                    "talking_points": data.get("talking_points", []),
                    "prep_questions": data.get("prep_questions", []),
                }
            except Exception as exc:
                logger.warning("Dossier LLM call failed, using fallback: %s", exc)

        return {
            "news_summary": f"Target intelligence profile compiled for {company_name} targeting the {job_title} position.",
            "talking_points": [
                f"Highlight prior system design and reliability experience relevant to {job_title}.",
                "Demonstrate hands-on testing rigor, containerized deployment, and CI/CD pipelines.",
                "Emphasize cross-functional communication between engineering, product, and QA.",
            ],
            "prep_questions": [
                f"What are the highest-priority milestones for the {job_title} in the first 90 days?",
                f"How does the engineering team at {company_name} balance technical debt with feature delivery?",
                "Can you walk me through the team's typical deployment cycle and incident post-mortem culture?",
                "What architectural decisions or stack migrations is the team evaluating this year?",
            ],
        }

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
