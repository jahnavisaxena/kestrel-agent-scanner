"""app/schemas/finding.py — Finding response schema."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.models.finding import FindingSeverity


class FindingResponse(BaseModel):
    id: uuid.UUID
    scan_run_id: uuid.UUID
    plugin_id: str
    category: str
    severity: FindingSeverity
    title: str
    description: str
    evidence: dict
    remediation: Optional[str]
    compliance: dict
    created_at: datetime

    model_config = {"from_attributes": True}
