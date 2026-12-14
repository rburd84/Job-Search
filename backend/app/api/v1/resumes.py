import io
from uuid import UUID
import xml.etree.ElementTree as ET
import zipfile

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pypdf import PdfReader
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from yaml import reader

from app.core.database import get_db_session
from app.core.security import get_current_user_claims
from app.domain.entities import Resume
from app.models.models import Resume as ResumeModel
from app.schemas.resumes import ResumeCreateRequest, ResumeResponse, ResumeUpdateRequest

router = APIRouter(prefix="/resumes/", tags=["Resumes"])

def extract_text_from_docx_bytes(content: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(content)) as docx_zip:
        xml_content = docx_zip.read("word/document.xml")

    tree = ET.fromstring(xml_content)
    paragraphs: list[str] = []

    # In Word XML, paragraphs are <w:p> and text runs are <w:t>
    for node in tree.iter():
        if node.tag.endswith("}p"):
            para_texts = [
                child.text
                for child in node.iter()
                if child.tag.endswith("}t") and child.text
            ]
            if para_texts:
                paragraphs.append("".join(para_texts).strip())

    return "\n\n".join(paragraphs)


@router.post("/", response_model=ResumeResponse, status_code=status.HTTP_201_CREATED)
async def create_resume(
        payload: ResumeCreateRequest,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ResumeResponse:
    user_id = UUID(claims["sub"])

    domain_resume = Resume(
        user_id=user_id,
        title=payload.title,
        raw_text=payload.raw_text,
        is_primary=payload.is_primary,
    )
    if not domain_resume.validate():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid resume content.",
        )

    if payload.is_primary:
        await db.execute(
            update(ResumeModel).where(ResumeModel.user_id == user_id).values(is_primary=False)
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


@router.get("", response_model=list[ResumeResponse])
@router.get("/", response_model=list[ResumeResponse])
async def list_resumes(
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> list[ResumeResponse]:
    user_id = UUID(claims["sub"])
    stmt = select(ResumeModel).where(ResumeModel.user_id == user_id).order_by(ResumeModel.created_at)
    results = (await db.scalars(stmt)).all()
    return [ResumeResponse.model_validate(res) for res in results]


@router.get("/{resume_id}/", response_model=ResumeResponse)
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


@router.delete("/{resume_id}/", status_code=status.HTTP_204_NO_CONTENT)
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


@router.patch(("/{resume_id}/primary/"), response_model=ResumeResponse)
async def set_primary_resume(
        resume_id: UUID,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ResumeResponse:
    user_id = UUID(claims["sub"])
    await db.execute(
        update(ResumeModel)
        .where(ResumeModel.user_id == user_id)
        .values(is_primary=False)
    )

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

    resume.is_primary = True
    await db.commit()
    await db.refresh(resume)
    return ResumeResponse.model_validate(resume)


@router.delete("/{resume_id}/", status_code=status.HTTP_204_NO_CONTENT)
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


@router.patch("/{resume_id}/", response_model=ResumeResponse)
async def update_resume(
        resume_id: UUID,
        payload: ResumeUpdateRequest,
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> ResumeResponse:
    user_id = UUID(claims["sub"])

    model_resume = await db.scalar(
        select(ResumeModel).where(
            ResumeModel.id == resume_id,
            ResumeModel.user_id == user_id,
        )
    )
    if model_resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found."
        )

    if payload.is_primary:
        await db.execute(
            update(ResumeModel).where(ResumeModel.user_id == user_id).values(is_primary=False)
        )
        model_resume.is_primary = True

    if payload.title is not None and payload.raw_text.strip():
        model_resume.title = payload.title.strip()

    if payload.raw_text is not None and payload.raw_text.strip():
        domain_resume = Resume(
            entity_id=model_resume.id,
            user_id=user_id,
            title=model_resume.title,
            raw_text=payload.raw_text.strip(),
            is_primary=model_resume.is_primary,
        )
        if not domain_resume.validate():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Resume content must contain at least 20 words."
            )
        model_resume.raw_text = domain_resume.raw_text

    await db.commit()
    await db.refresh(model_resume)
    return ResumeResponse.model_validate(model_resume)


@router.post("/parse-document/")
async def parse_resume_document(
        file: UploadFile = File(...),
        claims: dict = Depends(get_current_user_claims),
) -> dict:
    filename = file.filename or "resume"
    extension = filename.lower().split(".")[-1]

    if extension not in {"pdf", "docx", "doc", "txt", "md"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Unsupported format. Please upload a .pdf, .docx, or .txt document."
            ),
        )

    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds the 5MB limit.",
        )

    extracted_text = ""

    try:
        if extension == "pdf":
            reader = PdfReader(io.BytesIO(content))
            pages_text = [page.extract_text() or "" for page in reader.pages]
            extracted_text = "\n\n".join(p.strip() for p in pages_text if p.strip())

        elif extension in {"doc", "docx"}:
            extracted_text = extract_text_from_docx_bytes(content)

        elif extension in {"txt", "md"}:
            extracted_text = content.decode("utf-8", errors="replace")

    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unable to read document contents: {str(exc)}",
        )

    if len(extracted_text.strip()) < 20:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "Could not extract meaningful text. Please ensure the document"
                " contains selectable text, not scanned images."
            ),
        )

    # Derive clean title from filename: "John_Doe_Resume_2026.pdf" -> "John Doe Resume 2026"
    base_name = filename.rsplit(".", 1)[0]
    clean_title = (
            base_name.replace("_", " ").replace("-", " ").strip().title() or "Resume"
    )

    return {
        "filename": filename,
        "suggested_title": clean_title,
        "extracted_text": extracted_text.strip(),
        "character_count": len(extracted_text.strip()),
    }





















