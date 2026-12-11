from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db_session
from app.core.security import get_current_user_claims
from app.domain.entities import Company, InvalidStageTransitionError, \
    JobApplication, Resume
from app.domain.enums import ApplicationStage
from app.models.models import (
    ApplicationStageHistory as ApplicationStageHistoryModel, Company as CompanyModel,
    JobApplication as JobApplicationModel, Optimization, Resume as ResumeModel,
)
from app.schemas.applications import (
    ApplicationCreateRequest, ApplicationListResponse, ApplicationResponse,
    ApplicationUpdateRequest, OptimizeResponse
)
from app.services.optimization import (OptimizationEngine, ReportExporter,
                                       AITailorService, ResearchWorkerService, KeywordAuditService);

router = APIRouter(prefix="/applications", tags=["Job Applications"])


def _to_domain(row: JobApplicationModel) -> JobApplication:
    return JobApplication(
        entity_id=row.id,
        user_id=row.user_id,
        company_id=row.company_id,
        company_name=row.company.name if row.company else "",
        job_title=row.job_title,
        description=row.description,
        stage=row.stage,
        location=row.location or "",
        source_url=row.source_url or "",
        match_score=float(row.match_score) if row.match_score is not None else None,
        notes=row.notes or "",
        applied_at=row.applied_at,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_response(row: JobApplicationModel) -> ApplicationResponse:
    return ApplicationResponse(
        id=row.id,
        user_id=row.user_id,
        company_id=row.company_id,
        company_name=row.company.name if row.company else "",
        job_title=row.job_title,
        location=row.location,
        source_url=row.source_url,
        description=row.description,
        stage=row.stage,
        match_score=float(row.match_score) if row.match_score is not None else None,
        notes=row.notes,
        applied_at=row.applied_at,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


async def _fetch_filtered_rows(
        db: AsyncSession,
        user_id: UUID,
        q: str | None = None,
        stage: ApplicationStage | None = None,
        days: int | None = None,
) -> list[JobApplicationModel]:
    stmt = (
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.user_id == user_id)
        .order_by(JobApplicationModel.created_at.desc())
    )
    if stage is not None:
        stmt = stmt.where(JobApplicationModel.stage == stage)
    if days is not None:
        cutoff = datetime.now(UTC) - timedelta(days=days)
        stmt = stmt.where(JobApplicationModel.created_at >= cutoff)
    if q:
        term = f"%{q.strip().lower()}%"
        stmt = stmt.join(JobApplicationModel.company).where(
            or_(
                JobApplicationModel.job_title.ilike(term),
                JobApplicationModel.location.ilike(term),
                JobApplicationModel.description.ilike(term),
                CompanyModel.name.ilike(term),
            )
        )
    return list((await db.scalars(stmt)).all())


@router.get("", response_model=ApplicationListResponse)
@router.get("/", response_model=ApplicationListResponse)
async def list_applications(
        q: str | None = Query(default=None, description="Search term for title, company, or location"),
        search: str | None = Query(default=None, description="Search keyword alias"),
        stage: ApplicationStage | None = None,
        limit: int = Query(default=50, ge=1, le=100),
        offset: int = Query(default=0, ge=0),
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ApplicationListResponse:
    user_id = UUID(claims["sub"])
    query_term = q or search

    # Query all apps
    base_stmt = (
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.user_id == user_id)
        .order_by(JobApplicationModel.created_at.desc())
    )
    all_resumes = await db.scalars(base_stmt)
    all_user_apps = all_resumes.all()

    domain_all = [_to_domain(app) for app in all_user_apps]
    pipeline_metrics = ReportExporter.calculate_pipeline_metrics(domain_all)

    query = (
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.user_id == user_id)
    )

    if stage:
        query = query.where(JobApplicationModel.stage == stage)
    if query_term and query_term.strip():
        term = f"%{query_term.strip().lower()}%"
        query = query.join(JobApplicationModel.company).where(
            JobApplicationModel.job_title.ilike(f"%{term}%")
            | CompanyModel.name.ilike(f"%{term}%")
            | JobApplicationModel.location.ilike(f"%{term}%")
        )

    filtered_resumes = await db.scalars(query.order_by(JobApplicationModel.created_at.desc()))
    filtered_apps = filtered_resumes.all()
    total_matching = len(filtered_apps)

    paginated_apps = filtered_apps[offset:offset + limit]

    return ApplicationListResponse(
        total=total_matching,
        items=[_to_response(app) for app in paginated_apps],
        metrics=pipeline_metrics,
    )


@router.post("", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
async def create_application(
        payload: ApplicationCreateRequest,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ApplicationResponse:
    user_id = UUID(claims["sub"])

    domain_company = Company(name=payload.company_name, location=payload.location)
    model_company = await db.scalar(
        select(CompanyModel).where(CompanyModel.normalized_name == domain_company.normalized_name)
    )
    if model_company is None:
        model_company = CompanyModel(
            id=domain_company.get_id(),
            name=domain_company.name,
            normalized_name=domain_company.normalized_name,
            location=domain_company.location,
        )
        db.add(model_company)
        await db.flush()

    domain_app = JobApplication(
        user_id=user_id,
        company_id=model_company.id,
        company_name=model_company.name,
        job_title=payload.job_title,
        description=payload.description,
        stage=payload.stage,
        location=payload.location,
        source_url=payload.source_url,
        notes=payload.notes,
    )

    model_app = JobApplicationModel(
        id=domain_app.get_id(),
        user_id=domain_app.user_id,
        company_id=domain_app.company_id,
        job_title=domain_app.job_title,
        location=domain_app.location or None,
        source_url=domain_app.source_url or None,
        description=domain_app.description,
        stage=domain_app.stage,
        match_score=domain_app.match_score,
        notes=domain_app.notes or None,
        applied_at=domain_app.applied_at,
    )
    db.add(model_app)

    db.add(
        ApplicationStageHistoryModel(
            application_id=model_app.id,
            from_stage=None,
            to_stage=model_app.stage,
        )
    )
    await db.commit()

    created = await db.scalar(
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.id == model_app.id)
    )
    return _to_response(created)


@router.get("/export/csv")
async def export_applications_csv(
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> Response:
    user_id = UUID(claims["sub"])
    stmt = (
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.user_id == user_id)
        .order_by(JobApplicationModel.created_at.desc())
    )
    result = await db.scalars(stmt)
    model_apps = result.all()

    domain_entities = [_to_domain(app) for app in model_apps]

    exporter = ReportExporter()
    csv_bytes = exporter.generate_report(domain_entities)

    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="job_applications_report.csv"'
        },
    )


@router.patch("/{application_id}", response_model=ApplicationResponse)
async def update_application(
        application_id: UUID,
        payload: ApplicationUpdateRequest,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ApplicationResponse:
    user_id = UUID(claims["sub"])
    model_app = await db.scalar(
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.id == application_id, JobApplicationModel.user_id == user_id)
    )
    if model_app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job application not found.")

    if payload.stage is not None and payload.stage != model_app.stage:
        domain_app = _to_domain(model_app)
        try:
            history_entry = domain_app.transition_stage(payload.stage)
        except InvalidStageTransitionError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        model_app.stage = domain_app.stage
        model_app.applied_at = domain_app.applied_at
        if history_entry is not None:
            db.add(
                ApplicationStageHistoryModel(
                    id=history_entry.get_id(),
                    application_id=model_app.id,
                    from_stage=history_entry.from_stage,
                    to_stage=history_entry.to_stage,
                    changed_at=history_entry.changed_at,
                )
            )

    if payload.job_title is not None:
        model_app.job_title = payload.job_title.strip()
    if payload.location is not None:
        model_app.location = payload.location.strip()
    if payload.source_url is not None:
        model_app.source_url = payload.source_url.strip()
    if payload.description is not None:
        model_app.description = payload.description.strip()
    if payload.notes is not None:
        model_app.notes = payload.notes.strip()

    await db.commit()
    await db.refresh(model_app)
    return _to_response(model_app)


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_application(
        application_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> None:
    user_id = UUID(claims["sub"])
    model_app = await db.scalar(
        select(JobApplicationModel).where(
            JobApplicationModel.id == application_id,
            JobApplicationModel.user_id == user_id
        )
    )
    if model_app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="job application not found.")
    await db.delete(model_app)
    await db.commit()


@router.post("/{application_id}/optimize", response_model=OptimizeResponse)
async def optimize_application(
        application_id: UUID,
        resume_id: UUID | None = Query(default=None,
                                       description="Optional resume ID; defaults to user's primary resume"),
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> OptimizeResponse:
    user_id = UUID(claims["sub"])

    model_app = await db.scalar(
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(JobApplicationModel.id == application_id, JobApplicationModel.user_id == user_id)
    )
    if model_app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="job application not found.")

    if resume_id is not None:
        model_resume = await db.scalar(
            select(ResumeModel).where(ResumeModel.id == resume_id, ResumeModel.user_id == user_id)
        )
    else:
        model_resume = await db.scalar(
            select(ResumeModel).where(ResumeModel.user_id == user_id, ResumeModel.is_primary == True)  # noqa: E712
        )
        if model_resume is None:
            model_resume = await db.scalar(
                select(ResumeModel).where(ResumeModel.user_id == user_id).order_by(ResumeModel.created_at.desc())
            )

    if model_resume is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No resume found. Please create a resume profile before optimizing."
        )

    domain_app = _to_domain(model_app)
    domain_resume = Resume(
        entity_id=model_resume.id,
        user_id=model_resume.user_id,
        title=model_resume.title,
        raw_text=model_resume.raw_text,
        is_primary=model_resume.is_primary,
    )

    engine = OptimizationEngine()
    score, artifact = engine.analyze(domain_app, domain_resume)
    model_app.match_score = score

    model_artifact = Optimization(
        id=artifact.get_id(),
        application_id=model_app.id,
        resume_id=model_resume.id,
        missing_keywords=artifact.missing_keywords,
        buzzword_flags=artifact.buzzword_flags,
        tailored_bullets=artifact.tailored_bullets,
        cover_letter_draft=artifact.cover_letter_draft,
    )
    db.add(model_artifact)
    await db.commit()
    await db.refresh(model_artifact)

    return OptimizeResponse(
        application_id=model_artifact.application_id,
        resume_id=model_artifact.resume_id,
        match_score=score,
        missing_keywords=model_artifact.missing_keywords,
        buzzword_flags=model_artifact.buzzword_flags,
        tailored_bullets=model_artifact.tailored_bullets,
        cover_letter_draft=model_artifact.cover_letter_draft,
    )


@router.post("/{application_id}/audit")
async def audit_application_keywords(
        application_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> dict:
    user_id = UUID(claims["sub"])

    # 1. Fetch the application with its company loaded
    model_app = await db.scalar(
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(
            JobApplicationModel.id == application_id,
            JobApplicationModel.user_id == user_id,
        )
    )
    if model_app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")

    # 2. Fetch the candidate's primary resume (or newest resume if none marked primary)
    model_resume = await db.scalar(
        select(ResumeModel)
        .where(ResumeModel.user_id == user_id)
        .order_by(ResumeModel.is_primary.desc(), ResumeModel.created_at.desc())
    )
    if model_resume is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No resume found. Please save a resume in the Resumes manager first.",
        )

    # 3. Instantiate Domain Entities & run KeywordAuditService
    domain_app = _to_domain(model_app)
    domain_resume = Resume(
        entity_id=model_resume.id,
        user_id=model_resume.user_id,
        title=model_resume.title,
        raw_text=model_resume.raw_text,
        is_primary=model_resume.is_primary,
    )

    auditor = KeywordAuditService()
    result = auditor.execute(application=domain_app, resume=domain_resume)

    # 4. Persist calculated match score onto the application record
    calculated_score = result["data"]["match_score"]
    model_app.match_score = calculated_score
    await db.commit()
    await db.refresh(model_app)

    return {
        "application_id": str(model_app.id),
        "resume_title": model_resume.title,
        "match_score": calculated_score,
        "matched_keywords": result["data"]["matched_keywords"],
        "missing_keywords": result["data"]["missing_keywords"],
        "buzzword_flags": result["data"]["buzzword_flags"],
    }

@router.get("/{application_id}/tailor")
@router.post("/{application_id}/tailor")
async def tailor_application_content(
        application_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> dict:
    user_id = UUID(claims["sub"])

    model_app = await db.scalar(
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(
            JobApplicationModel.id == application_id,
            JobApplicationModel.user_id == user_id,
        )
    )
    if model_app is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found."
        )

    model_resume = await db.scalar(
        select(ResumeModel)
        .where(ResumeModel.user_id == user_id)
        .order_by(ResumeModel.is_primary.desc(), ResumeModel.created_at.desc())
    )
    if model_resume is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No resume found. Please create a resume first."
        )

    domain_app = _to_domain(model_app)
    domain_resume = Resume(
        entity_id=model_resume.id,
        user_id=model_resume.user_id,
        title=model_resume.title,
        raw_text=model_resume.raw_text,
        is_primary=model_resume.is_primary,
    )

    tailor_service = AITailorService()
    result = tailor_service.execute(application=domain_app, resume=domain_resume)

    # return {
    #     "application_id": str(model_app.id),
    #     "resume_title": model_resume.title,
    #     "tailored_bullets": result["data"]["tailored_bullets"],
    #     "cover_letter_draft": result["data"]["cover_letter_draft"],
    # }
    return result["data"]


@router.post("/{application_id}/research")
async def generate_company_research(
    application_id: UUID,
    claims: dict = Depends(get_current_user_claims),
    db: AsyncSession = Depends(get_db_session),
) -> dict:
    user_id = UUID(claims["sub"])

    # 1. Fetch application with joined company
    model_app = await db.scalar(
        select(JobApplicationModel)
        .options(selectinload(JobApplicationModel.company))
        .where(
            JobApplicationModel.id == application_id,
            JobApplicationModel.user_id == user_id,
        )
    )
    if model_app is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found."
        )

    company_name = model_app.company.name if model_app.company else "Target Employer"

    # 2. Instantiate Domain Entity & Run DossierWorkerService
    # domain_company = Company(
    #     entity_id=model_app.company_id,
    #     name=company_name,
    # )
    research_worker = ResearchWorkerService()
    research = research_worker.generate_interview_intel(
        company_name=company_name,
        job_title=model_app.job_title,
        description=model_app.description,
    )
    # research = research_worker.trigger_on_interview(domain_company)

    # 3. Enrich with role-targeted prep questions
    # role_questions = [
    #     f"What are the highest-priority milestones for the {model_app.job_title} role in the first 90 days?",
    #     f"How does the engineering team at {company_name} handle tech debt, CI/CD, and production deployments?",
    #     "Can you walk me through the typical lifecycle of a feature from conception to release?",
    #     "What does the cross-functional collaboration between Product, Design, and Engineering look like day-to-day?",
    # ]

    return {
        "application_id": str(model_app.id),
        "company_name": company_name,
        "job_title": model_app.job_title,
        "news_summary": research["news_summary"],
        "prep_questions": research["prep_questions"],
        "talking_points": research["talking_points"],
        "fetched_at": datetime.now(UTC).isoformat(),
    }
