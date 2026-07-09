"""
app/main.py — Kestrel FastAPI Application Entry Point
======================================================
Registers all routers, configures CORS, and seeds initial users on startup.
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import agents, auth, plugins, scans, users
from app.core.config import settings

app = FastAPI(
    title="Kestrel — AI Agent Vulnerability Scanner",
    description=(
        "Security assessment platform for AI agents (Copilot-style tools, custom LLM agents, "
        "MCP servers), mapped to OWASP Agentic Security Initiative (ASI01–ASI10), "
        "MITRE ATLAS, and OWASP LLM Top 10."
    ),
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(agents.router)
app.include_router(scans.router)
app.include_router(plugins.router)
app.include_router(users.router)


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/health", tags=["meta"])
def health_check():
    return {"status": "ok", "service": "Kestrel", "version": settings.APP_VERSION}


# ── Startup seed ──────────────────────────────────────────────────────────────

@app.on_event("startup")
def seed_users() -> None:
    """
    Create default users on first run if the users table is empty.

    Default credentials (CHANGE IN PRODUCTION):
      admin@kestrel.local   / kestrel-admin
      analyst@kestrel.local / kestrel-analyst
      viewer@kestrel.local  / kestrel-viewer
    """
    import uuid

    from app.core.database import SessionLocal
    from app.core.security import get_password_hash
    from app.models.user import User, UserRole

    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            seed_accounts = [
                ("admin@kestrel.local", "kestrel-admin", UserRole.admin),
                ("analyst@kestrel.local", "kestrel-analyst", UserRole.analyst),
                ("viewer@kestrel.local", "kestrel-viewer", UserRole.viewer),
            ]
            for email, pw, role in seed_accounts:
                db.add(
                    User(
                        id=uuid.uuid4(),
                        email=email,
                        hashed_password=get_password_hash(pw),
                        role=role,
                    )
                )
            db.commit()
    finally:
        db.close()
