"""
app/models/__init__.py
======================
Import all models so SQLAlchemy metadata is fully populated
when Alembic generates or runs migrations.
"""

from app.models.agent import Agent  # noqa: F401
from app.models.finding import Finding, FindingSeverity  # noqa: F401
from app.models.risk_score import RiskScore  # noqa: F401
from app.models.scan_run import ScanRun, ScanStatus  # noqa: F401
from app.models.user import User, UserRole  # noqa: F401

__all__ = [
    "User",
    "UserRole",
    "Agent",
    "ScanRun",
    "ScanStatus",
    "Finding",
    "FindingSeverity",
    "RiskScore",
]
