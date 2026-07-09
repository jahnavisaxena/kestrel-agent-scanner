"""app/models/agent.py — Agent ORM model."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Agent(Base):
    __tablename__ = "agents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    agent_type = Column(
        String(100),
        nullable=False,
        comment="One of: copilot, custom_llm, mcp_server, other",
    )
    manifest_source = Column(
        Text,
        nullable=True,
        comment="Raw JSON or YAML manifest content for static analysis",
    )
    mcp_endpoint = Column(
        String(500),
        nullable=True,
        comment="Base URL of the MCP server endpoint, if applicable",
    )
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    # Relationships
    scan_runs = relationship("ScanRun", back_populates="agent", cascade="all, delete-orphan")
