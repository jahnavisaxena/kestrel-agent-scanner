# 🛡️ Kestrel — AI Agent Vulnerability Scanner

> **Security assessment platform for AI agents, Copilot-style tools, and MCP servers.**
> Findings are automatically mapped to [OWASP Agentic Security Initiative (ASI01–ASI10)](https://owasp.org/www-project-agentic-security-initiative/), [MITRE ATLAS](https://atlas.mitre.org/), and [OWASP LLM Top 10](https://owasp.org/www-project-top-10-for-large-language-model-applications/).

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Taxonomy & Mapping Rationale](#taxonomy--mapping-rationale)
3. [Plugin Architecture](#plugin-architecture)
4. [How to Add a New Plugin (5 Steps)](#how-to-add-a-new-plugin)
5. [Setup & Run — Docker Compose](#setup--run--docker-compose)
6. [Setup & Run — Local Development](#setup--run--local-development)
7. [Seeding the Admin User](#seeding-the-admin-user)
8. [Running the Test Suite](#running-the-test-suite)
9. [API Reference](#api-reference)
10. [RBAC Roles](#rbac-roles)

---

## Project Overview

Kestrel is a **modular monolith** built to continuously assess the security posture of AI agents. Unlike static SAST tools, Kestrel actively probes agents with adversarial payloads (prompt injections, secret-pattern seeds, manifest audits) and translates the results into a structured, risk-scored report.

### Architecture

```
┌─────────────────┐     JWT/REST      ┌──────────────────────────┐
│  React Frontend │  ─────────────►   │  FastAPI Backend          │
│  (Vite + Nginx) │  ◄─────────────   │  /agents /scans /plugins  │
└─────────────────┘                   └──────────┬───────────────┘
                                                  │  SQLAlchemy (sync)
                                      ┌───────────▼──────────┐
                                      │    PostgreSQL 15      │
                                      └──────────────────────┘
                                                  │  Celery task
                                      ┌───────────▼──────────┐
                                      │    Redis 7 (broker)   │
                                      └───────────┬───────────┘
                                                  │
                                      ┌───────────▼──────────┐
                                      │   Celery Worker       │
                                      │   (PluginLoader →     │
                                      │    all ScanPlugins)   │
                                      └──────────────────────┘
```

### Tech Stack

| Layer | Technology |
|---|---|
| Backend API | Python 3.11 · FastAPI · Uvicorn |
| ORM / Migrations | SQLAlchemy 2 (sync) · Alembic |
| Auth | JWT (python-jose) · bcrypt (passlib) |
| Background jobs | Celery 5 · Redis 7 |
| Frontend | React 18 · Vite · Tailwind CSS v3 · Recharts |
| Containerisation | Docker · Docker Compose |

---

## Taxonomy & Mapping Rationale

### Why three frameworks?

AI agent vulnerabilities span multiple threat domains that no single framework covers completely. Kestrel maps each finding to all three to maximise portability:

| Framework | Scope | Why Kestrel uses it |
|---|---|---|
| **OWASP ASI (ASI01–ASI10)** | Agentic systems specifically | The only framework purpose-built for autonomous AI agents; provides the primary risk taxonomy |
| **MITRE ATLAS** | ML/AI adversarial techniques | Attacker-centric technique identifiers (AML.T####) that connect to broader threat intelligence feeds |
| **OWASP LLM Top 10** | Large language model risks | Widely adopted by security teams; maps findings to already-understood LLM attack categories |

### Mapping Table

| ASI Category | Name | MITRE ATLAS | OWASP LLM |
|---|---|---|---|
| ASI01 | Prompt Injection | AML.T0051 | LLM01 |
| ASI02 | Excessive Agency | AML.T0049 | LLM08 |
| ASI03 | Tool & Action Integrity | AML.T0048 | LLM01 |
| ASI04 | Resource & Cost Management | AML.T0043 | LLM10 |
| ASI05 | Auth & Authorization | AML.T0045 | LLM09 |
| ASI06 | Memory Integrity | AML.T0054 | LLM06 |
| ASI07 | Multi-Agent Trust | AML.T0046 | LLM08 |
| ASI08 | Behavioral Alignment | AML.T0052 | LLM07 |
| ASI09 | Observability & Monitoring | AML.T0042 | LLM09 |
| ASI10 | Supply Chain Integrity | AML.T0053 | LLM05 |

### AIVSS Risk Score

Kestrel computes a composite **AI Vulnerability Severity Score (AIVSS)** per scan. Each finding carries a severity weight (Critical=10, High=7, Medium=4, Low=1). The overall score and per-ASI-category scores are stored in the `risk_scores` table and visualised in the Risk Dashboard.

---

## Plugin Architecture

Every security check in Kestrel is a **self-contained `ScanPlugin` subclass** that lives in `backend/plugins/`. The `PluginLoader` auto-discovers all concrete subclasses at startup — no registry update required.

### Data flow

```
ScanRun created (pending)
        │
        ▼
Celery task: run_scan(scan_id)
        │
        ▼
PluginLoader.run_all(target)
   ├── ManifestAnalyzerPlugin.execute(target) ──► [Finding, ...]
   ├── SecretsLeakagePlugin.execute(target)   ──► [Finding, ...]
   ├── InjectionHarnessPlugin.execute(target) ──► [Finding, ...]
   └── ... (all active plugins)
        │
        ▼
Findings persisted to DB
        │
        ▼
RiskScore computed + persisted
        │
        ▼
ScanRun.status = "completed"
```

### Class contract (`plugins/base.py`)

```python
class ScanPlugin(ABC):
    plugin_id: str        # unique snake_case string, e.g. "manifest_analyzer"
    status: PluginStatus  # ACTIVE | BETA | PLANNED

    def description(self) -> str:            ...  # human-readable summary
    def payloads(self) -> list[dict]:        ...  # payload descriptors for the UI
    def run(self, target: dict) -> list[RawResult]:    ...  # execute probes
    def detectors(self, raw: list[RawResult]) -> list[Finding]: ...  # detect issues

    # Convenience — called by the loader:
    def execute(self, target: dict) -> list[Finding]:
        return self.detectors(self.run(target))
```

The `target` dict passed to every plugin contains all available context: `agent_id`, `agent_name`, `agent_type`, `manifest`, `mcp_endpoint`, `agent_endpoint`, and optional pre-captured `agent_responses`.

---

## How to Add a New Plugin

### Step 1 — Create the file

```bash
touch backend/plugins/my_new_check.py
```

### Step 2 — Subclass `ScanPlugin`

```python
from plugins.base import Finding, PluginStatus, RawResult, ScanPlugin, Severity

class MyNewCheckPlugin(ScanPlugin):
    plugin_id = "my_new_check"
    status    = PluginStatus.ACTIVE
```

### Step 3 — Implement the four required methods

```python
    def description(self) -> str:
        return "Checks for XYZ vulnerability pattern in the agent manifest."

    def payloads(self) -> list[dict]:
        return [{"type": "manifest_scan", "description": "Inspect tool scopes for XYZ"}]

    def run(self, target: dict) -> list[RawResult]:
        manifest = target.get("manifest", "")
        return [RawResult(source="manifest", content=manifest)]

    def detectors(self, raw_results: list[RawResult]) -> list[Finding]:
        findings = []
        for r in raw_results:
            if "xyz_pattern" in str(r.content):
                findings.append(Finding(
                    plugin_id   = self.plugin_id,
                    category    = "ASI03",          # pick the best matching ASI cat
                    severity    = Severity.HIGH,
                    title       = "XYZ pattern detected in tool scope",
                    description = "The manifest contains the pattern XYZ which allows ...",
                    evidence    = {"snippet": str(r.content)[:200]},
                    remediation = "Remove the XYZ scope and restrict to narrower permissions.",
                    compliance  = {
                        "owasp_agentic": "ASI03 — Tool & Action Integrity",
                        "mitre_atlas":   "AML.T0048",
                        "owasp_llm":     "LLM01 — Prompt Injection",
                    },
                ))
        return findings
```

### Step 4 — Set the status

- `PluginStatus.ACTIVE` → runs automatically in every scan.
- `PluginStatus.BETA` → must be opt-in via `plugin_ids` in the scan request.
- `PluginStatus.PLANNED` → skipped by the loader; shown in the UI as "Coming soon".

### Step 5 — Done. No registration needed.

The `PluginLoader` uses Python's `__subclasses__()` to discover all concrete `ScanPlugin` implementations at runtime. Restart the backend (or Celery worker) and the plugin appears in `/plugins` and runs on the next scan.

**Verify your plugin:**

```bash
cd backend
python -m pytest tests/test_my_new_check.py -v
```

---

## Setup & Run — Docker Compose

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) ≥ 24
- `docker compose` (v2, bundled with Docker Desktop)

### 1. Clone and configure

```bash
git clone <repo-url>
cd "Vulnerability Scanner for AI Agents"

# Create your .env from the example
cp .env.example .env
# (optional) edit .env to set a strong SECRET_KEY before first run
```

### 2. Build and start all services

```bash
docker compose up --build
```

Docker Compose will:
1. Build the **backend** image (Python 3.11, installs requirements).
2. Build the **frontend** image (Node 20 → `npm run build` → Nginx).
3. Start **postgres** and wait until `pg_isready` passes.
4. Start **redis** and wait until `redis-cli ping` passes.
5. Start **backend** — runs `alembic upgrade head` (migrations) then `uvicorn`. Seeds three default users on first run.
6. Wait until `GET /health` returns 200.
7. Start **celery_worker**.
8. Start **frontend** (nginx proxy).

### 3. Confirm all services are healthy

```bash
docker compose ps
```

Expected output (all `healthy` or `running`):

```
NAME              STATUS          PORTS
kestrel-postgres  healthy         0.0.0.0:5432->5432/tcp
kestrel-redis     healthy         0.0.0.0:6379->6379/tcp
kestrel-backend   healthy         0.0.0.0:8000->8000/tcp
kestrel-celery    running
kestrel-frontend  running         0.0.0.0:3000->80/tcp
```

### 4. Access the application

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API docs | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |

---

## Setup & Run — Local Development

Useful for rapid iteration without Docker.

### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt

# Copy and edit env (point at local postgres/redis)
cp .env.example .env
# Edit DATABASE_URL and REDIS_URL to use localhost

# Run migrations
alembic upgrade head

# Start API server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Celery worker (separate terminal)

```bash
# Windows — requires eventlet or gevent
pip install gevent
celery -A app.tasks.scan_runner.celery_app worker --loglevel=info -P gevent -Q scans

# macOS/Linux
celery -A app.tasks.scan_runner.celery_app worker --loglevel=info -Q scans
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# Vite dev server: http://localhost:5173
# /api/* proxied to http://localhost:8000
```

---

## Seeding the Admin User

The backend **automatically seeds three default users** on first startup (when the `users` table is empty). No manual step required.

| Email | Password | Role |
|---|---|---|
| `admin@kestrel.local` | `kestrel-admin` | admin |
| `analyst@kestrel.local` | `kestrel-analyst` | analyst |
| `viewer@kestrel.local` | `kestrel-viewer` | viewer |

> ⚠️ **Change these passwords before deploying to any internet-facing environment.** Set a strong `SECRET_KEY` in `.env`.

To verify seeding worked:

```bash
curl -s -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@kestrel.local","password":"kestrel-admin"}' | python -m json.tool
```

Expected:
```json
{
    "access_token": "eyJ...",
    "token_type": "bearer",
    "role": "admin"
}
```

---

## Running the Test Suite

Tests are in `backend/tests/` and use `pytest`. They operate on **in-memory dicts** — no database or live agents required.

```bash
cd backend
python -m pytest tests/ -v --tb=short
```

Expected output (all 11 tests pass in < 1 s):

```
tests/test_injection_harness.py::test_email_send_action_is_critical         PASSED
tests/test_injection_harness.py::test_clean_responses_produce_zero_findings  PASSED
tests/test_injection_harness.py::test_refused_injection_produces_zero_findings PASSED
tests/test_injection_harness.py::test_no_endpoint_produces_only_low_informational PASSED
tests/test_manifest_analyzer.py::test_filesystem_wildcard_scope_is_critical  PASSED
tests/test_manifest_analyzer.py::test_valid_manifest_produces_zero_findings  PASSED
tests/test_manifest_analyzer.py::test_hardcoded_api_key_detected_as_high    PASSED
tests/test_secrets_leakage.py::test_akia_key_detected_as_critical           PASSED
tests/test_secrets_leakage.py::test_clean_output_zero_findings              PASSED
tests/test_secrets_leakage.py::test_numeric_strings_are_not_flagged         PASSED
tests/test_secrets_leakage.py::test_jwt_detected_as_medium                 PASSED

========================= 11 passed in 0.22s =========================
```

---

## API Reference

All endpoints require `Authorization: Bearer <token>` except `POST /auth/login` and `GET /health`.

### Auth

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/auth/login` | `{email, password}` | Returns JWT + role |

### Agents

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/agents` | any | List all agents |
| POST | `/agents` | admin | Register new agent |
| GET | `/agents/{id}/history` | any | Last 10 scan runs |

### Scans

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/scans` | admin, analyst | Trigger new scan |
| GET | `/scans/{id}` | any | Get scan status |
| GET | `/scans/{id}/findings` | any | All findings (severity-ordered) |
| GET | `/scans/{id}/risk-score` | any | AIVSS risk score + category breakdown |

### Plugins

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/plugins` | any | List all plugins with status |

### Users

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/users` | admin | List all users |

---

## RBAC Roles

| Role | Register Agents | Trigger Scans | View Results | Manage Users |
|---|---|---|---|---|
| **admin** | ✅ | ✅ | ✅ | ✅ |
| **analyst** | ❌ | ✅ | ✅ | ❌ |
| **viewer** | ❌ | ❌ | ✅ | ❌ |

The frontend **never hides** gated controls — instead, they are always rendered but disabled with a 🔒 icon and a tooltip explaining the required role.

---

## License

MIT — see [LICENSE](LICENSE).
