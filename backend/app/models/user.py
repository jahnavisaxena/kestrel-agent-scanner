"""app/models/user.py — User ORM model with role enum."""

from __future__ import annotations

import enum
import uuid

from sqlalchemy import Column, String
from sqlalchemy.dialects.postgresql import ENUM as PGEnum, UUID

from app.core.database import Base


class UserRole(str, enum.Enum):
    """str enum so role values compare equal to plain strings in RBAC checks."""
    admin = "admin"
    analyst = "analyst"
    viewer = "viewer"


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(PGEnum(UserRole, name="userrole", create_type=False), nullable=False, default=UserRole.viewer)
