from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.domain.enums import UserRole


try:
    import email_validator as _ev   # noqa: F401
    from pydantic import EmailStr

    ValidatedEmail = EmailStr
except ImportError:
    ValidatedEmail = Annotated[str, StringConstraints(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]


class UserRegisterRequest(BaseModel):
    email: ValidatedEmail
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = UserRole.SEEKER


class UserLoginRequest(BaseModel):
    email: ValidatedEmail
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: ValidatedEmail
    full_name: str
    role: UserRole
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse



























