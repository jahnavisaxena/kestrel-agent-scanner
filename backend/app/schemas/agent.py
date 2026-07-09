"""app/schemas/agent.py — Agent create and response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class AgentCreate(BaseModel):
    name: str
    agent_type: str
    manifest_source: Optional[str] = None
    mcp_endpoint: Optional[str] = None


class AgentResponse(BaseModel):
    id: uuid.UUID
    name: str
    agent_type: str
    manifest_source: Optional[str]
    mcp_endpoint: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}
