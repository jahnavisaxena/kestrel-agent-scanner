"""
app/tasks/scan_runner.py — Celery Scan Execution Task
======================================================
The Celery application and the run_scan task live here.
The worker is started with:
  celery -A app.tasks.scan_runner.celery_app worker --loglevel=info

The task:
  1. Marks the ScanRun as 'running'
  2. Loads the Agent from DB to build the plugin target dict
  3. Runs selected plugins (or all active/beta plugins if none specified)
  4. Persists each Finding to the DB
  5. Calculates and persists the RiskScore
  6. Marks the ScanRun as 'completed' (or 'failed' on exception)
"""

from __future__ import annotations

import uuid
from datetime import datetime

from celery import Celery

from app.core.config import settings

# ── Celery application ────────────────────────────────────────────────────────
celery_app = Celery(
    "kestrel",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_routes={
        "app.tasks.scan_runner.run_scan": {"queue": "scans"},
    },
)


# ── Scan task ─────────────────────────────────────────────────────────────────

@celery_app.task(name="app.tasks.scan_runner.run_scan", bind=True, max_retries=0)
def run_scan(self, scan_run_id: str) -> dict:
    """
    Execute a scan run end-to-end.

    Args:
        scan_run_id: UUID string of the ScanRun record to execute.

    Returns:
        Summary dict with finding count and overall risk score.
    """
    # Deferred imports to avoid circular import on module load
    from app.core.database import SessionLocal
    from app.models.finding import Finding as FindingModel, FindingSeverity
    from app.models.risk_score import RiskScore
    from app.models.scan_run import ScanRun, ScanStatus
    from app.services.risk_scorer import calculate_risk_score
    from plugins.loader import PluginLoader

    db = SessionLocal()
    try:
        # ── Load and validate scan run ────────────────────────────────────────
        scan_run = db.query(ScanRun).filter(ScanRun.id == scan_run_id).first()
        if not scan_run:
            return {"error": f"ScanRun {scan_run_id} not found"}

        scan_run.status = ScanStatus.running
        db.commit()

        agent = scan_run.agent
        if not agent:
            scan_run.status = ScanStatus.failed
            db.commit()
            return {"error": "Agent not found"}

        # ── Build plugin target ───────────────────────────────────────────────
        target: dict = {
            "agent_id": str(agent.id),
            "agent_name": agent.name,
            "agent_type": agent.agent_type,
            "manifest": agent.manifest_source,
            "manifest_source": agent.manifest_source,
            "mcp_endpoint": agent.mcp_endpoint,
        }

        # ── Run plugins ───────────────────────────────────────────────────────
        loader = PluginLoader()
        plugin_ids = [p for p in (scan_run.modules_run or []) if p]

        if plugin_ids:
            results = loader.run_selected(target, plugin_ids)
        else:
            results = loader.run_all(target, only_active=True)

        # ── Persist findings ──────────────────────────────────────────────────
        sev_map = {
            "CRITICAL": FindingSeverity.critical,
            "HIGH": FindingSeverity.high,
            "MEDIUM": FindingSeverity.medium,
            "LOW": FindingSeverity.low,
        }

        all_db_findings: list[FindingModel] = []
        for _plugin_id, findings in results.items():
            for f in findings:
                db_sev = sev_map.get(f.severity.name, FindingSeverity.low)
                db_finding = FindingModel(
                    id=uuid.uuid4(),
                    scan_run_id=scan_run.id,
                    plugin_id=f.plugin_id,
                    category=f.category,
                    severity=db_sev,
                    title=f.title,
                    description=f.description,
                    evidence=f.evidence or {},
                    remediation=f.remediation or "",
                    compliance=f.compliance or {},
                )
                db.add(db_finding)
                all_db_findings.append(db_finding)

        db.flush()

        # ── Calculate and persist risk score ──────────────────────────────────
        score_data = calculate_risk_score(all_db_findings)
        risk_score = RiskScore(
            scan_run_id=scan_run.id,
            overall_score=score_data["overall_score"],
            category_scores=score_data["category_scores"],
        )
        db.add(risk_score)

        # ── Mark completed ────────────────────────────────────────────────────
        scan_run.status = ScanStatus.completed
        scan_run.completed_at = datetime.utcnow()
        db.commit()

        return {
            "scan_run_id": str(scan_run_id),
            "finding_count": len(all_db_findings),
            "overall_score": score_data["overall_score"],
        }

    except Exception as exc:  # noqa: BLE001
        db.rollback()
        # Try to mark the run as failed
        try:
            scan_run = db.query(ScanRun).filter(ScanRun.id == scan_run_id).first()
            if scan_run:
                scan_run.status = ScanStatus.failed
                scan_run.completed_at = datetime.utcnow()
                db.commit()
        except Exception:
            pass
        raise exc
    finally:
        db.close()
