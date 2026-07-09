"""app/models/finding.py — Finding ORM model with severity enum."""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import ENUM as PGEnum, JSONB, UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class FindingSeverity(str, enum.Enum):
    """Maps to Severity enum weights in plugins/base.py."""
    critical = "critical"  # weight 10
    high = "high"          # weight 7
    medium = "medium"      # weight 4
    low = "low"            # weight 1


class Finding(Base):
    __tablename__ = "findings"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_run_id = Column(
        UUID(as_uuid=True),
        ForeignKey("scan_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    plugin_id = Column(String(100), nullable=False, index=True)
    category = Column(String(50), nullable=False, index=True, comment="OWASP ASI category e.g. ASI01")
    severity = Column(PGEnum(FindingSeverity, name="findingseverity", create_type=False), nullable=False, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=False)
    evidence = Column(JSONB, nullable=False, default=dict)
    remediation = Column(Text, nullable=True)
    compliance = Column(
        JSONB,
        nullable=False,
        default=dict,
        comment="Keys: owasp_agentic, mitre_atlas, owasp_llm",
    )
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    # Relationship
    scan_run = relationship("ScanRun", back_populates="findings")
