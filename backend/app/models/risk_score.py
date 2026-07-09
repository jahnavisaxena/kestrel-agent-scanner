"""app/models/risk_score.py — RiskScore ORM model."""

from __future__ import annotations

from sqlalchemy import Column, Float, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class RiskScore(Base):
    __tablename__ = "risk_scores"

    scan_run_id = Column(
        UUID(as_uuid=True),
        ForeignKey("scan_runs.id", ondelete="CASCADE"),
        primary_key=True,
    )
    overall_score = Column(
        Float,
        nullable=False,
        default=0.0,
        comment="AIVSS-inspired overall risk score 0.0–10.0",
    )
    category_scores = Column(
        JSONB,
        nullable=False,
        default=dict,
        comment="Per-ASI-category scores {ASI01: 7.5, ASI02: 3.0, ...}",
    )

    # Relationship
    scan_run = relationship("ScanRun", back_populates="risk_score")
