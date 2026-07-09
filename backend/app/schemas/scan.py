"""app/schemas/scan.py — Scan trigger, status, and risk score schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.models.scan_run import ScanStatus


class ScanCreate(BaseModel):
    agent_id: uuid.UUID
    plugin_ids: Optional[list[str]] = None
    """If None or empty, all ACTIVE + BETA plugins are run."""


class ScanResponse(BaseModel):
    id: uuid.UUID
    agent_id: uuid.UUID
    status: ScanStatus
    modules_run: list[str]
    started_at: datetime
    completed_at: Optional[datetime]

    model_config = {"from_attributes": True}


class RiskScoreResponse(BaseModel):
    scan_run_id: uuid.UUID
    overall_score: float
    category_scores: dict

    model_config = {"from_attributes": True}
