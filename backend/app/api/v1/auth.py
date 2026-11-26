from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db_session
from app.core.security import create_access_token, get_current_user_claims, verify_password
from app.domain.entities import User
from app.models.models import User as UserModel
from app.schemas.auth import TokenResponse, UserLoginRequest, UserRegisterRequest, UserResponse

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register_user(
        payload: UserRegisterRequest,
        db: AsyncSession = Depends(get_db_session),
) -> TokenResponse:
    existing = await db.scalar(select(UserModel).where(UserModel.email == payload.email.lower()))
    if existing is not None:
        raise HTTPException(
            status_code = status.HTTP_409_CONFLICT,
            detail = "An account with this email already exists.",
        )

    domain_user = User(
        email=payload.email,
        full_name=payload.full_name,
        role=payload.role,
        raw_password=payload.password,
    )
    if not domain_user.validate():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid user data.")

    model_user = UserModel(
        id=domain_user.get_id(),
        email=domain_user.email,
        password_hash=domain_user.password_hash,
        full_name=domain_user.full_name,
        role=domain_user.role,
    )
    db.add(model_user)
    await db.commit()
    await db.refresh(model_user)

    token = create_access_token(model_user.id, model_user.email, model_user.role.value)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(model_user))


@router.post("/login", response_model=TokenResponse)
async def login_user(
        payload: UserLoginRequest,
        db: AsyncSession = Depends(get_db_session),
) -> TokenResponse:
    model_user = await db.scalar(select(UserModel).where(UserModel.email == payload.email.lower()))

    if model_user is None or not verify_password(payload.password, model_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    domain_user = User(
        entity_id=model_user.id,
        email=model_user.email,
        full_name=model_user.full_name,
        role=model_user.role,
        password_hash=model_user.password_hash,
    )
    if not domain_user.verify_password(payload.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    token = create_access_token(
        model_user.id,
        model_user.email,
        model_user.role.value if hasattr(model_user.role, "value") else str(model_user.role),
    )
    return TokenResponse(access_token=token, token_type="bearer", user=UserResponse.model_validate(model_user),)


@router.get("/me", response_model=UserResponse)
async def get_current_profile(
        claims: dict = Depends(get_current_user_claims),
        db: AsyncSession = Depends(get_db_session),
) -> UserResponse:
    user_id = UUID(claims["sub"])
    model_user = await db.get(UserModel, user_id)
    if model_user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return UserResponse.model_validate(model_user)
