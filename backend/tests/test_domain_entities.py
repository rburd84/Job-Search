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


class TestDomainEntities(unittest.TestCase):
    def test_user_inheritance_and_encapsulation(self) -> None:
        user = User(
            email="Applicant@University.EDU",
            full_name="Cory James",
            role=UserRole.SEEKER,
            raw_password="StrongPassword123!",
        )
        # Verify BaseEntity inheritance and encapsulation
        self.assertIsInstance(user, BaseEntity)
        self.assertEqual(user.email, "applicant@university.edu")
        self.assertTrue(user.validate())
        self.assertTrue(user.verify_password("StrongPassword123!"))
        self.assertFalse(user.verify_password("WrongPassword"))
        # Confirms password not stored in plain text
        self.assertNotEqual(user.password_hash, "StrongPassword123!")

    def test_job_application_state_machine_transitions(self) -> None:
        app = JobApplication(
            user_id=uuid4(),
            company_id=uuid4(),
            company_name="Cloud Labs",
            job_title="Backend Python Engineer",
            description="Build FastAPI microservices with PostgreSQL.",
            stage=ApplicationStage.WISHLIST,
        )
        self.assertEqual(app.stage, ApplicationStage.WISHLIST)
        self.assertIsNone(app.applied_at)

        # Valid transition: Wishlist -> Applied
        history1 = app.transition_stage(ApplicationStage.APPLIED)
        self.assertIsNotNone(history1)
        self.assertEqual(app.stage, ApplicationStage.APPLIED)
        self.assertIsNotNone(app.applied_at)

        # Valid transition: Applied -> Interviewing
        history2 = app.transition_stage(ApplicationStage.INTERVIEWING)
        self.assertIsNotNone(history2)
        self.assertEqual(history2.from_stage, ApplicationStage.APPLIED)
        self.assertEqual(history2.to_stage, ApplicationStage.INTERVIEWING)

    def test_job_application_state_machine_block(self) -> None:
        app = JobApplication(
            user_id=uuid4(),
            company_id=uuid4(),
            company_name="NorthLake FinTech",
            job_title="Software Developer",
            description="Python and React engineering.",
            stage=ApplicationStage.WISHLIST,
        )
        # State machine rule: Wishlist CANNOT jump directly to Offer
        with self.assertRaises(InvalidStageTransitionError):
            app.transition_stage(ApplicationStage.OFFER)

        # State should remain Wishlist
        self.assertEqual(app.stage, ApplicationStage.WISHLIST)

    def test_resume_and_company_validation(self) -> None:
        resume = Resume(
            user_id=uuid4(),
            title="Tech Resume",
            raw_text="Experienced Python FastAPI developer building microservices."
        )
        self.assertTrue(resume.validate())
        self.assertIn("fastapi", resume.get_clean_tokens())

        company = Company(name="   Acme  Corporation        ", location="New York, NY")
        self.assertEqual(company.normalized_name, "acme corporation")
        self.assertTrue(company.validate())


if __name__ == "__main__":
    unittest.main()




























