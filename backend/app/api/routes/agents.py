"""app/api/routes/agents.py — Agent CRUD and history."""

from __future__ import annotations

import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.agent import Agent
from app.models.scan_run import ScanRun
from app.schemas.agent import AgentCreate, AgentResponse
from app.schemas.scan import ScanResponse

router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("", response_model=List[AgentResponse])
def list_agents(
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    """List all registered agents. Accessible to all authenticated roles."""
    return db.query(Agent).order_by(Agent.created_at.desc()).all()


@router.post("", response_model=AgentResponse, status_code=201)
def create_agent(
    agent_in: AgentCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_role("admin")),
):
    """Register a new agent. Admin only."""
    agent = Agent(id=uuid.uuid4(), **agent_in.model_dump())
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return agent


@router.get("/{agent_id}/history", response_model=List[ScanResponse])
def agent_history(
    agent_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Return the last 10 scan runs for an agent, newest first."""
    agent = db.query(Agent).filter(Agent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    return (
        db.query(ScanRun)
        .filter(ScanRun.agent_id == agent_id)
        .order_by(ScanRun.started_at.desc())
        .limit(10)
        .all()
    )
