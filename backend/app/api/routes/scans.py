"""app/api/routes/scans.py — Trigger scans and retrieve results."""

from __future__ import annotations

import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.finding import Finding
from app.models.risk_score import RiskScore
from app.models.scan_run import ScanRun, ScanStatus
from app.schemas.finding import FindingResponse
from app.schemas.scan import RiskScoreResponse, ScanCreate, ScanResponse

router = APIRouter(prefix="/scans", tags=["scans"])


@router.post("", response_model=ScanResponse, status_code=201)
def trigger_scan(
    scan_in: ScanCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_role("admin", "analyst")),
):
    """
    Trigger a new scan for an agent.
    Accessible to admin and analyst roles.
    Queues a Celery background task immediately.
    """
    scan_run = ScanRun(
        id=uuid.uuid4(),
        agent_id=scan_in.agent_id,
        status=ScanStatus.pending,
        modules_run=scan_in.plugin_ids or [],
    )
    db.add(scan_run)
    db.commit()
    db.refresh(scan_run)

    # Queue the Celery task (import deferred to avoid startup-time side effects)
    from app.tasks.scan_runner import run_scan  # noqa: PLC0415
    run_scan.delay(str(scan_run.id))

    return scan_run


@router.get("/{scan_id}", response_model=ScanResponse)
def get_scan(
    scan_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Get the status and metadata of a scan run."""
    scan = db.query(ScanRun).filter(ScanRun.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan


@router.get("/{scan_id}/findings", response_model=List[FindingResponse])
def get_scan_findings(
    scan_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Return all findings for a completed scan, ordered by severity weight desc."""
    scan = db.query(ScanRun).filter(ScanRun.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return (
        db.query(Finding)
        .filter(Finding.scan_run_id == scan_id)
        .order_by(Finding.created_at.asc())
        .all()
    )


@router.get("/{scan_id}/risk-score", response_model=RiskScoreResponse)
def get_risk_score(
    scan_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Return the AIVSS-inspired risk score for a completed scan."""
    score = db.query(RiskScore).filter(RiskScore.scan_run_id == scan_id).first()
    if not score:
        raise HTTPException(
            status_code=404,
            detail="Risk score not yet available. The scan may still be running.",
        )
    return score
