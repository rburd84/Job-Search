import unittest
from uuid import uuid4

from app.domain.base import BaseEntity
from app.domain.entities import (
    Company,
    InvalidStageTransitionError,
    JobApplication,
    Resume,
    User,
)
from app.domain.enums import ApplicationStage, UserRole
from app.services.base import BaseOptimizationService
from app.services.optimization import (
    AITailorService,
    ResearchWorkerService,
    KeywordAuditService,
    ReportExporter,
)


class TestOOPAndStateMachine(unittest.TestCase):
    def test_inheritance_and_encapsulation(self) -> None:
        user = User(
            email="Applicant@University.EDU",
            full_name="Alex Rivera",
            role=UserRole.SEEKER,
            raw_password="StrongPassword123!",
        )
        self.assertIsInstance(user, BaseEntity)
        self.assertEqual(user.email, "applicant@university.edu")
        self.assertTrue(user.validate())
        self.assertTrue(user.verify_password("StrongPassword123!"))
        self.assertFalse(user.verify_password("WrongPassword"))

        # password hash is never stored in plain text
        self.assertNotEqual(user.password_hash, "StrongPassword123!")

    def test_report_export(self) -> None:
        uid = uuid4()
        cid = uuid4()
        app_entity = JobApplication(
            user_id=uid,
            company_id=cid,
            company_name="CloudScale Labs",
            job_title="Backend Python Engineer",
            description="Build FastAPI microservices with PostgreSQL, Alembic, and Docker.",
            stage=ApplicationStage.APPLIED,
        )
        company_entity = Company(name="CloudScale Labs", location="Seattle, WA")

        # check across different BaseEntity subclasses
        entities: list[BaseEntity] = [app_entity, company_entity]
        rows = [entity.to_report_row() for entity in entities]
        self.assertEqual(rows[0]["Job Title"], "Backend Python Engineer")
        self.assertEqual(rows[1]["Company Name"], "CloudScale Labs")

        exporter = ReportExporter(report_title="Sprint 1 Verification Report")
        csv_text = exporter.generate_report([app_entity]).decode("utf-8")
        self.assertIn("Sprint 1 Verification Report", csv_text)
        self.assertIn("Generated At:", csv_text)
        self.assertIn("Backend Python Engineer", csv_text)

    def test_stage_transitions(self) -> None:
        app_entity = JobApplication(
            user_id=uuid4(),
            company_id=uuid4(),
            company_name="Northstar FinTech",
            job_title="Full-Stack Developer",
            description="Develop React 19 and FastAPI applications with PostgreSQL.",
            stage=ApplicationStage.WISHLIST,
        )

        # direct jump Wishlist -> Offer must raise InvalidStageTransitionError
        with self.assertRaises(InvalidStageTransitionError):
            app_entity.transition_stage(ApplicationStage.OFFER)

        h1 = app_entity.transition_stage(ApplicationStage.APPLIED)
        self.assertIsNotNone(h1)
        self.assertEqual(app_entity.stage, ApplicationStage.APPLIED)
        self.assertIsNotNone(app_entity.applied_at)

        h2 = app_entity.transition_stage(ApplicationStage.INTERVIEWING)
        self.assertIsNotNone(h2)
        self.assertEqual(h2.from_stage, ApplicationStage.APPLIED)
        self.assertEqual(h2.to_stage, ApplicationStage.INTERVIEWING)

    def test_optimization_services(self) -> None:
        app_entity = JobApplication(
            user_id=uuid4(),
            company_id=uuid4(),
            company_name="CloudScale Labs",
            job_title="Python Backend Engineer",
            description="Seeking Python FastAPI PostgreSQL Alembic Docker developer.",
        )
        resume = Resume(
            user_id=app_entity.user_id,
            title="Primary Resume",
            raw_text="Experienced Python FastAPI PostgreSQL engineer who is a team player.",
            is_primary=True,
        )

        services: list[BaseOptimizationService] = [
            KeywordAuditService(),
            AITailorService(),
            ResearchWorkerService(),
        ]
        results = [svc.execute(app_entity, resume) for svc in services]
        self.assertEqual(results[0]["service"], "KeywordAuditService")
        self.assertIn("alembic", results[0]["data"]["missing_keywords"])
        self.assertIn("team player", results[0]["data"]["buzzword_flags"])
        self.assertEqual(results[1]["service"], "AITailorService")
        self.assertEqual(results[2]["service"], "ResearchWorkerService")


if __name__ == "__main__":
    unittest.main()