"""Initial Kestrel schema

Revision ID: 001
Revises:
Create Date: 2026-07-03
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── Enum types (idempotent) ───────────────────────────────────────────────
    # Use raw SQL with DO $$ block so re-running is always safe
    op.execute("DO $$ BEGIN CREATE TYPE userrole AS ENUM ('admin','analyst','viewer'); EXCEPTION WHEN duplicate_object THEN NULL; END $$")
    op.execute("DO $$ BEGIN CREATE TYPE scanstatus AS ENUM ('pending','running','completed','failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$")
    op.execute("DO $$ BEGIN CREATE TYPE findingseverity AS ENUM ('critical','high','medium','low'); EXCEPTION WHEN duplicate_object THEN NULL; END $$")

    # ── users ─────────────────────────────────────────────────────────────────
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("role", postgresql.ENUM("admin", "analyst", "viewer", name="userrole", create_type=False), nullable=False, server_default="viewer"),
    )
    op.create_index("ix_users_email", "users", ["email"])

    # ── agents ────────────────────────────────────────────────────────────────
    op.create_table(
        "agents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("agent_type", sa.String(100), nullable=False),
        sa.Column("manifest_source", sa.Text, nullable=True),
        sa.Column("mcp_endpoint", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
    )

    # ── scan_runs ─────────────────────────────────────────────────────────────
    op.create_table(
        "scan_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "agent_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("agents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "status",
            postgresql.ENUM("pending", "running", "completed", "failed", name="scanstatus", create_type=False),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("modules_run", postgresql.ARRAY(sa.String), nullable=True),
        sa.Column("started_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
        sa.Column("completed_at", sa.DateTime, nullable=True),
    )
    op.create_index("ix_scan_runs_agent_id", "scan_runs", ["agent_id"])

    # ── findings ──────────────────────────────────────────────────────────────
    op.create_table(
        "findings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "scan_run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("scan_runs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("plugin_id", sa.String(100), nullable=False),
        sa.Column("category", sa.String(50), nullable=False),
        sa.Column(
            "severity",
            postgresql.ENUM("critical", "high", "medium", "low", name="findingseverity", create_type=False),
            nullable=False,
        ),
        sa.Column("title", sa.String(500), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("evidence", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("remediation", sa.Text, nullable=True),
        sa.Column("compliance", postgresql.JSONB, nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_findings_scan_run_id", "findings", ["scan_run_id"])
    op.create_index("ix_findings_plugin_id", "findings", ["plugin_id"])
    op.create_index("ix_findings_category", "findings", ["category"])
    op.create_index("ix_findings_severity", "findings", ["severity"])

    # ── risk_scores ───────────────────────────────────────────────────────────
    op.create_table(
        "risk_scores",
        sa.Column(
            "scan_run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("scan_runs.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("overall_score", sa.Float, nullable=False, server_default="0.0"),
        sa.Column("category_scores", postgresql.JSONB, nullable=False, server_default="{}"),
    )


def downgrade() -> None:
    op.drop_table("risk_scores")
    op.drop_index("ix_findings_severity", "findings")
    op.drop_index("ix_findings_category", "findings")
    op.drop_index("ix_findings_plugin_id", "findings")
    op.drop_index("ix_findings_scan_run_id", "findings")
    op.drop_table("findings")
    op.drop_index("ix_scan_runs_agent_id", "scan_runs")
    op.drop_table("scan_runs")
    op.drop_table("agents")
    op.drop_index("ix_users_email", "users")
    op.drop_table("users")
    op.execute("DROP TYPE IF EXISTS findingseverity")
    op.execute("DROP TYPE IF EXISTS scanstatus")
    op.execute("DROP TYPE IF EXISTS userrole")
