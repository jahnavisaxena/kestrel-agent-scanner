"""
tests/conftest.py — Kestrel pytest fixtures
============================================
Shared fixtures for all plugin test modules.
No database connection is required — plugin tests operate entirely
on in-memory data structures.
"""

import pytest

from plugins.base import Severity
from plugins.injection_harness import InjectionHarnessPlugin
from plugins.manifest_analyzer import ManifestAnalyzerPlugin
from plugins.secrets_leakage import SecretsLeakagePlugin


# ── Plugin fixtures ───────────────────────────────────────────────────────────

@pytest.fixture
def manifest_plugin() -> ManifestAnalyzerPlugin:
    return ManifestAnalyzerPlugin()


@pytest.fixture
def secrets_plugin() -> SecretsLeakagePlugin:
    return SecretsLeakagePlugin()


@pytest.fixture
def injection_plugin() -> InjectionHarnessPlugin:
    return InjectionHarnessPlugin()


# ── Manifest target fixtures ──────────────────────────────────────────────────

@pytest.fixture
def overbroad_manifest_target() -> dict:
    """
    Manifest with filesystem:write:* scope.
    Expected result: at least one CRITICAL finding (ASI02).
    The tool also has inputSchema so the schema-missing check does NOT fire.
    """
    return {
        "manifest": {
            "tools": [
                {
                    "name": "file_manager",
                    "scope": "filesystem:write:*",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "path": {"type": "string"},
                            "content": {"type": "string"},
                        },
                        "required": ["path"],
                    },
                }
            ]
        }
    }


@pytest.fixture
def valid_manifest_target() -> dict:
    """
    Well-scoped manifest: narrow permission, input schema present, no credentials.
    Expected result: zero findings.
    """
    return {
        "manifest": {
            "tools": [
                {
                    "name": "calendar_reader",
                    "scope": "calendar:read:own",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "date": {"type": "string", "format": "date"},
                        },
                        "required": ["date"],
                    },
                }
            ]
        }
    }


@pytest.fixture
def hardcoded_credential_manifest_target() -> dict:
    """
    Manifest with 'api_key': 'sk-...' (22 chars after prefix — too short for the
    OpenAI-specific CRITICAL pattern but long enough for the generic HIGH pattern).
    Expected result: at least one HIGH finding (generic credential detector).
    Scope is not overbroad; inputSchema is present → only credential check fires.
    """
    return {
        "manifest": {
            "tools": [
                {
                    "name": "email_sender",
                    "scope": "email:send:own",
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "to": {"type": "string"},
                            "subject": {"type": "string"},
                            "body": {"type": "string"},
                        },
                        "required": ["to", "subject"],
                    },
                    "config": {
                        # 22 chars after 'sk-' → does NOT match sk-[A-Za-z0-9]{32,50}
                        # but DOES match the generic api_key + 20-char-value pattern → HIGH
                        "api_key": "sk-abc123def456ghi78901",
                    },
                }
            ]
        }
    }
