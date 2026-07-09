"""app/api/routes/users.py — GET /users (admin only)."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.user import User
from app.schemas.user import UserResponse

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=List[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    _user=Depends(require_role("admin")),
):
    """List all registered users and their roles. Admin only."""
    return db.query(User).order_by(User.email).all()
