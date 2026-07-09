"""app/api/routes/plugins.py — GET /plugins (analyst+ only)."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_role
from app.models.finding import Finding
from app.schemas.plugin import PluginInfo
from plugins.loader import PluginLoader

router = APIRouter(prefix="/plugins", tags=["plugins"])

# Module-level singleton to avoid re-walking the package on every request
_loader: PluginLoader | None = None


def _get_loader() -> PluginLoader:
    global _loader
    if _loader is None:
        _loader = PluginLoader()
    return _loader


@router.get("", response_model=List[PluginInfo])
def list_plugins(
    db: Session = Depends(get_db),
    _user=Depends(require_role("admin", "analyst")),
):
    """
    List all registered plugins with status badge and live finding counts.
    Finding counts are totalled across all completed scans.
    """
    loader = _get_loader()

    # Aggregate finding counts per plugin_id across all scans
    rows = (
        db.query(Finding.plugin_id, func.count(Finding.id))
        .group_by(Finding.plugin_id)
        .all()
    )
    finding_counts = {row[0]: row[1] for row in rows}

    return [
        PluginInfo(**p)
        for p in loader.list_plugins(include_finding_counts=finding_counts)
    ]
