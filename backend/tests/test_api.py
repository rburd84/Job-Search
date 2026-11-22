import unittest
from collections.abc import AsyncGenerator

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import get_db_session
from app.main import create_app
from app.models.models import BaseModel


class _AsyncSessionProxy:
    def __init__(self, sync_session: Session) -> None:
        self._sync = sync_session

    def add(self, instance) -> None:
        self._sync.add(instance)

    async def execute(self, statement):
        return self._sync.execute(statement)

    async def scalar(self, statement):
        return self._sync.scalar(statement)

    async def scalars(self, statement):
        return self._sync.scalars(statement)

    async def get(self, entity, ident):
        return self._sync.get(entity, ident)

    async def delete(self, instance) -> None:
        self._sync.delete(instance)

    async def flush(self) -> None:
        self._sync.flush()

    async def commit(self) -> None:
        self._sync.commit()

    async def refresh(self, instance) -> None:
        self._sync.refresh(instance)


class TestAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={'check_same_thread': False},
            poolclass=StaticPool,
        )
        BaseModel.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine, expire_on_commit=False)

        app = create_app()

        async def override_db() -> AsyncGenerator[_AsyncSessionProxy, None]:
            session = self.SessionLocal()
            try:
                yield _AsyncSessionProxy(session)
            finally:
                session.close()

        app.dependency_overrides[get_db_session] = override_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        BaseModel.metadata.drop_all(self.engine)
        self.engine.dispose()

    def _register_and_auth_headers(self) -> dict[str, str]:
        resp = self.client.post(
            "/api/v1/auth/register",
            json={
                "email": "alex@university.edu",
                "full_name": "Alex Luis",
                "password": "TestPassValue987!",
                "role":"seeker",
            },
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        token = resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_health_check(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "ok")

    def test_full_end_to_end_flow(self) -> None:
        headers = self._register_and_auth_headers()

        resume_response = self.client.post(
            "/api/v1/resumes",
            headers=headers,
            json={
                "title": "Software Engineer Resume",
                "raw_text": "Experienced Python, FastAPI, Docker, PostgreSQL, and Git developer.",
                "is_primary": True,
            },
        )
        self.assertEqual(resume_response.status_code, 201, resume_response.text)

        # Create two job applications
        j1 = self.client.post(
            "/api/v1/applications/",
            headers=headers,
            json={
                "job_title": "Backend Python Engineer",
                "company_name": "CloudScale Labs",
                "location": "Remote",
                "source_url": "https://example.com/jobs/123",
                "description": "Seeking Python engineer with FastAPI, Docker, Kubernetes, and AWS experience.",
                "stage": "Wishlist",
            },
        )
        self.assertEqual(j1.status_code, 201, j1.text)
        app1_id = j1.json()["id"]

        j2 = self.client.post(
            "/api/v1/applications/",
            headers=headers,
            json={
                "job_title": "Full Stack Developer",
                "company_name": "Northstar FinTech",
                "location": "Austin, TX",
                "source_url": "https://example.com/jobs/456",
                "description": "Develop full-stack web applications with Python and React.",
                "stage": "Applied",
            },
        )
        self.assertEqual(j2.status_code, 201, j2.text)

        # search and filter
        search_response = self.client.get("/api/v1/applications?q=CloudScale", headers=headers)
        self.assertEqual(search_response.status_code, 200)
        self.assertEqual(search_response.json()["total"], 1)
        self.assertEqual(search_response.json()["items"][0]["company_name"], "CloudScale Labs")

        # transition rules check
        bad_patch = self.client.patch(
            f"/api/v1/applications/{app1_id}",
            headers=headers,
            json={"stage": "Offer"},
        )
        self.assertEqual(bad_patch.status_code, 400)

        good_patch = self.client.patch(
            f"/api/v1/applications/{app1_id}",
            headers=headers,
            json={"stage": "Applied"},
        )
        self.assertEqual(good_patch.status_code, 200)
        self.assertEqual(good_patch.json()["stage"], "Applied")

        # test optimization engine
        optimization_response = self.client.post(f"/api/v1/applications/{app1_id}/optimize", headers=headers)
        self.assertEqual(optimization_response.status_code, 200, optimization_response.text)
        optimization_data = optimization_response.json()
        self.assertIn("match_score", optimization_data)
        self.assertIn("missing_keywords", optimization_data)
        self.assertIn("tailored_bullets", optimization_data)

        # test metrics
        metrics_response = self.client.get("/api/v1/applications", headers=headers)
        self.assertEqual(metrics_response.status_code, 200)
        metrics = metrics_response.json()["metrics"]
        self.assertEqual(metrics["total_applications"], 2)
        self.assertEqual(metrics["applied_count"], 2)
        self.assertGreaterEqual(metrics["avg_match_score"], 0.0)

        # test csv download
        csv_response = self.client.get("/api/v1/applications/export/csv", headers=headers)
        self.assertEqual(csv_response.status_code, 200)
        self.assertIn("Job Search CRM Application Progress Report", csv_response.text)
        self.assertIn("CloudScale Labs", csv_response.text)
        self.assertIn("Northstar FinTech", csv_response.text)

        # clean Up
        delete_response = self.client.delete(f"/api/v1/applications/{app1_id}", headers=headers)
        self.assertEqual(delete_response.status_code, 204)
        after_list = self.client.get("/api/v1/applications", headers=headers)
        self.assertEqual(after_list.json()["total"], 1)



if __name__ == "__main__":
    unittest.main()


















