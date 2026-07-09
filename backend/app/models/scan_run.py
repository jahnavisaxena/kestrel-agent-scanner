"""app/models/scan_run.py — ScanRun ORM model with status enum."""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import ARRAY, ENUM as PGEnum, UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class ScanStatus(str, enum.Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class ScanRun(Base):
    __tablename__ = "scan_runs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agent_id = Column(
        UUID(as_uuid=True),
        ForeignKey("agents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    status = Column(
        PGEnum(ScanStatus, name="scanstatus", create_type=False),
        nullable=False,
        default=ScanStatus.pending,
    )
    modules_run = Column(
        ARRAY(String),
        nullable=False,
        default=list,
        comment="List of plugin_id strings that were / will be run",
    )
    started_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    # Relationships
    agent = relationship("Agent", back_populates="scan_runs")
    findings = relationship("Finding", back_populates="scan_run", cascade="all, delete-orphan")
    risk_score = relationship("RiskScore", back_populates="scan_run", uselist=False, cascade="all, delete-orphan")
