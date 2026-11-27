from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db_session
from app.core.security import get_current_user_claims
from app.domain.entities import Resume
from app.models.models import Resume as ResumeModel
from app.schemas.resumes import ResumeCreateRequest, ResumeResponse

router = APIRouter(prefix="/resumes", tags=["Resumes"])


@router.post("/", response_model=ResumeResponse, status_code=status.HTTP_201_CREATED)
async def create_resume(
        payload: ResumeCreateRequest,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ResumeResponse:
    user_id = UUID(claims["sub"])

    if payload.is_primary:
        await db.execute(
            update(ResumeModel).where(ResumeModel.user_id == user_id).values(is_primary=False)
        )

    domain_resume = Resume(
        user_id=user_id,
        title=payload.title,
        raw_text=payload.raw_text,
        is_primary=payload.is_primary,
    )

    model_resume = ResumeModel(
        id=domain_resume.get_id(),
        user_id=domain_resume.user_id,
        title=domain_resume.title,
        raw_text=domain_resume.raw_text,
        is_primary=domain_resume.is_primary,
    )
    db.add(model_resume)
    await db.commit()
    await db.refresh(model_resume)

    return ResumeResponse.model_validate(model_resume)


@router.get("/", response_model=list[ResumeResponse])
async def list_resumes(
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> list[ResumeResponse]:
    user_id = UUID(claims["sub"])
    stmt = select(ResumeModel).where(ResumeModel.user_id == user_id).order_by(ResumeModel.created_at)
    results = (await db.scalars(stmt)).all()
    return [ResumeResponse.model_validate(res) for res in results]


@router.get("/{resume_id}", response_model=ResumeResponse)
async def get_resume(
        resume_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ResumeResponse:
    user_id = UUID(claims["sub"])
    resume = await  db.get(ResumeModel, resume_id)
    if resume is None or resume.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    return ResumeResponse.model_validate(resume)


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_resume(
        resume_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> None:
    user_id = UUID(claims["sub"])
    resume = await db.get(ResumeModel, resume_id)
    if resume is None or resume.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    await db.delete(resume)
    await db.commit()


@router.patch(("/{resume_id}/primary"), response_model=ResumeResponse)
async def set_primary_resume(
        resume_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ResumeResponse:
    user_id = UUID(claims["sub"])

    resume = await db.scalar(
        select(ResumeModel).where(
            ResumeModel.id == resume_id,
            ResumeModel.user_id == user_id,
        )
    )
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found."
        )

    await db.execute(
        update(ResumeModel)
        .where(ResumeModel.user_id == user_id)
        .values(is_primary=False)
    )

    resume.is_primary = True
    await db.commit()
    await db.refresh(resume)
    return ResumeResponse.model_validate(resume)


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_resume(
        resume_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> None:
    user_id = UUID(claims["sub"])

    resume = await db.scalar(
        select(ResumeModel).where(
            ResumeModel.id == resume_id,
            ResumeModel.user_id == user_id,
        )
    )
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found."
        )

    await db.delete(resume)
    await db.commit()





















