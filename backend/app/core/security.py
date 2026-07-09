"""
app/core/security.py — JWT Auth and RBAC Dependencies
=======================================================
Provides:
  - Password hashing via bcrypt (passlib)
  - JWT create/decode (python-jose)
  - FastAPI dependencies: get_current_user, require_role
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ── Password utilities ────────────────────────────────────────────────────────

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def get_password_hash(plain: str) -> str:
    return pwd_context.hash(plain)


# ── JWT utilities ─────────────────────────────────────────────────────────────

def create_access_token(
    data: dict,
    expires_delta: Optional[timedelta] = None,
) -> str:
    payload = data.copy()
    expire = datetime.utcnow() + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload["exp"] = expire
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])


# ── FastAPI dependencies ──────────────────────────────────────────────────────

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    """Decode JWT and return the corresponding User ORM instance."""
    # Import here to avoid circular imports at module load time
    from app.models.user import User  # noqa: PLC0415

    creds_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(token)
        email: Optional[str] = payload.get("sub")
        if not email:
            raise creds_exc
    except JWTError:
        raise creds_exc

    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise creds_exc
    return user


def require_role(*roles: str):
    """
    Return a FastAPI dependency that enforces role-based access control.

    Usage:
        @router.post("/agents", dependencies=[Depends(require_role("admin"))])
        # or as a parameter:
        current_user: User = Depends(require_role("admin", "analyst"))
    """
    def _dependency(current_user=Depends(get_current_user)):
        # UserRole is a str enum, so direct string comparison works
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role(s): {', '.join(roles)}. "
                       f"Your role: {current_user.role}",
            )
        return current_user
    return _dependency
