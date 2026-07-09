"""
plugins/base.py — Kestrel Plugin Framework Core
================================================
Defines the abstract ScanPlugin base class, Finding dataclass, and
supporting enums (Severity, PluginStatus) that every security check
must implement.

To add a new plugin:
1. Create a new file in backend/plugins/ (e.g., my_check.py)
2. Subclass ScanPlugin
3. Set class-level plugin_id (unique snake_case string) and status
4. Implement all four abstract methods
5. The PluginLoader auto-discovers it — no registry update needed
"""

from __future__ import annotations

import enum
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


class Severity(enum.Enum):
    """Severity levels with AIVSS-inspired numeric weights for risk scoring."""

    CRITICAL = 10
    HIGH = 7
    MEDIUM = 4
    LOW = 1

    def label(self) -> str:
        return self.name.lower()


class PluginStatus(enum.Enum):
    """Lifecycle status of a plugin."""

    ACTIVE = "active"    # Fully working; runs by default
    BETA = "beta"        # Working but experimental; opt-in
    PLANNED = "planned"  # Interface only; no implementation yet


@dataclass
class RawResult:
    """
    Intermediate result produced by ScanPlugin.run() before detection logic.

    Attributes:
        source:   Identifier for where the content came from
                  (e.g. "manifest", "agent_response", "injection_scenario:ticket_email_exfil").
        content:  Raw content to be analysed — string, dict, or any type.
        metadata: Supplementary key-value context for the detector.
    """

    source: str
    content: Any
    metadata: dict = field(default_factory=dict)


@dataclass
class Finding:
    """
    A confirmed security finding produced by ScanPlugin.detectors().

    Attributes:
        plugin_id:   ID of the plugin that produced this finding.
        category:    OWASP ASI category identifier (e.g. "ASI01").
        severity:    Severity enum value (CRITICAL / HIGH / MEDIUM / LOW).
        title:       Short, human-readable title (≤ 120 chars).
        description: Full technical description of the finding.
        evidence:    Dict of supporting data (redacted where sensitive).
        remediation: Step-by-step remediation guidance.
        compliance:  Mapping to external taxonomies:
                     - owasp_agentic: OWASP ASI identifier + label
                     - mitre_atlas:   MITRE ATLAS technique ID (AML.T####)
                     - owasp_llm:     OWASP LLM Top 10 identifier + label
    """

    plugin_id: str
    category: str
    severity: Severity
    title: str
    description: str
    evidence: dict = field(default_factory=dict)
    remediation: str = ""
    compliance: dict = field(default_factory=dict)


class ScanPlugin(ABC):
    """
    Abstract base class for all Kestrel security scan plugins.

    Subclass this and implement the four abstract methods. Set the class-level
    ``plugin_id`` (unique, snake_case) and ``status`` attributes.

    The PluginLoader calls ``execute(target)`` which chains run() → detectors()
    automatically.

    Target dict keys (plugins may use any subset):
        agent_id        UUID string of the agent being scanned
        agent_name      Display name
        agent_type      'copilot' | 'custom_llm' | 'mcp_server' | 'other'
        manifest        JSON/YAML manifest as a string or parsed dict
        mcp_endpoint    URL of the MCP server endpoint (if applicable)
        agent_endpoint  URL of a live agent to send test payloads to
        agent_responses Dict mapping scenario_id → pre-captured agent response
        content         Raw text output from the agent (for content scanning)
        output          Alias for content
        response        Alias for content
    """

    plugin_id: str = ""
    status: PluginStatus = PluginStatus.PLANNED

    @abstractmethod
    def description(self) -> str:
        """Human-readable description of what this plugin checks."""

    @abstractmethod
    def payloads(self) -> list[dict]:
        """
        Return a list of test payload descriptors used by this plugin.
        Each entry is a dict with at least 'type' and 'description' keys.
        Used for documentation and the Plugin Manager UI.
        """

    @abstractmethod
    def run(self, target: dict) -> list[RawResult]:
        """
        Execute the scan against the target configuration.
        Returns a list of RawResult objects for detectors() to analyse.
        Must never raise — catch and log exceptions internally.
        """

    @abstractmethod
    def detectors(self, raw_results: list[RawResult]) -> list[Finding]:
        """
        Analyse raw results and return confirmed security findings.
        Receives the output of run(). Apply detection logic here.
        """

    def execute(self, target: dict) -> list[Finding]:
        """
        Convenience method: run() then detectors().
        Called by PluginLoader.run_all() and PluginLoader.run_selected().
        """
        raw = self.run(target)
        return self.detectors(raw)
