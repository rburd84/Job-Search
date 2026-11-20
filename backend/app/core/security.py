import base64
import hashlib
import hmac
import os
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings

try:
    from pwdlib import PasswordHash

    _pwd_hasher = PasswordHash.recommended()
except ImportError:
    _pwd_hasher = None

bearer_scheme = HTTPBearer(auto_error=True)


def hash_password(raw_password: str) -> str:
    if len(raw_password) < 8:
        raise ValueError('Password must be at least 8 characters long.')
    if _pwd_hasher is not None:
        return _pwd_hasher.hash(raw_password)
    salt = os.urandom(16)
    digest = hashlib.scrypt(raw_password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
    return "scrypt$" + base64.b64encode(salt).decode("ascii") + "$" + base64.b64encode(digest).decode("ascii")


def verify_password(raw_password: str, stored_hash: str) -> bool:
    if stored_hash.startswith("scrypt$"):
        _, salt_b64, digest_b64 = stored_hash.split("$", 2)
        salt = base64.b64decode(salt_b64.encode("ascii"))
        expected = base64.b64decode(digest_b64.encode("ascii"))
        actual = hashlib.scrypt(raw_password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
        return hmac.compare_digest(actual, expected)
    
    if _pwd_hasher is not None:
        return _pwd_hasher.verify(raw_password, stored_hash)
    return False


def create_access_token(user_id: UUID, email: str, role: str) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


def get_current_user_claims(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)) -> dict:
    return decode_access_token(credentials.credentials)
