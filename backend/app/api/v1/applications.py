from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db_session
from app.core.security import get_current_user_claims
from app.domain.entities import Company, InvalidStageTransitionError, \
    JobApplication, OptimizationArtifact, Resume
from app.domain.enums import ApplicationStage
from app.models.models import (
    ApplicationStageHistory as ApplicationStageHistoryModel, Company as CompanyModel,
    JobApplication as JobApplicationModel, Optimization, Resume as ResumeModel,
)
from app.schemas.applications import (
    ApplicationCreateRequest, ApplicationListResponse, ApplicationResponse,
    ApplicationUpdateRequest, OptimizeResponse
)
from app.services.optimization import OptimizationEngine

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


@router.get("/", response_model=ApplicationListResponse)
async def list_applications(
        q: str | None = Query(default=None, description="Search term for title, company, or location"),
        stage: ApplicationStage | None = Query(default=None, description="Filter by Application stage"),
        days: int | None = Query(default=None, ge=1, le=3650, description="Applications created in past N days"),
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ApplicationListResponse:
    user_id = UUID(claims["sub"])
    rows = await _fetch_filtered_rows(db, user_id=user_id, stage=stage, days=days)
    items = [_to_response(row) for row in rows]

    counts = {s.value: 0 for s in ApplicationStage}
    for item in items:
        counts[item.stage.value] = counts.get(item.stage.value, 0) + 1

    applied_or_later = counts["Applied"] + counts["Interviewing"] + counts["Offer"] + counts["Rejected"]
    interview_rate = round((counts["Interviewing"] + counts["Offer"]) / max(1, applied_or_later) * 100, 2)
    offer_rate = round(counts["Offer"] / max(1, applied_or_later) * 100, 2)

    return ApplicationListResponse(
        total=len(items),
        items=items,
        metrics={
            "total": len(items),
            "wishlist": counts["Wishlist"],
            "applied": counts["Applied"],
            "interviewing": counts["Interviewing"],
            "offer": counts["Offer"],
            "rejected": counts["Rejected"],
            "interview_rate_pct": interview_rate,
            "offer_rate_pct": offer_rate,
        },
    )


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
        resume_id: UUID | None = Query(default=None, description="Optional resume ID; defaults to user's primary resume"),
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





















