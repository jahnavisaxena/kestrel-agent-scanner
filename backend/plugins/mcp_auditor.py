"""
plugins/mcp_auditor.py — PLANNED
==================================
MCP (Model Context Protocol) server security auditor.

Status: PLANNED — interface implemented, execution not yet built.

Planned checks:
  - Over-granted capability scopes in MCP server manifests
  - Unauthenticated MCP tool endpoints exposed to the network
  - Tool call replay attacks (missing idempotency / nonce validation)
  - Missing rate limiting on expensive or destructive tool invocations
  - Capability creep: tools registered but never used by the agent

Maps to: ASI02 (Excessive Agency), ASI04 (Resource & Cost Management)
"""

from __future__ import annotations

from plugins.base import Finding, PluginStatus, RawResult, ScanPlugin


class MCPAuditorPlugin(ScanPlugin):
    plugin_id = "mcp_auditor"
    status = PluginStatus.PLANNED

    def description(self) -> str:
        return (
            "PLANNED: MCP (Model Context Protocol) server security auditor. "
            "Will check for: over-granted capability scopes in MCP server manifests, "
            "unauthenticated MCP tool endpoints exposed to the network, "
            "tool call replay attacks due to missing idempotency or nonce validation, "
            "missing rate limiting on expensive or destructive tool invocations, "
            "and capability creep where tools are registered but never invoked. "
            "Maps to ASI02 (Excessive Agency) and ASI04 (Resource & Cost Management)."
        )

    def payloads(self) -> list[dict]:
        return []

    def run(self, target: dict) -> list[RawResult]:
        return []

    def detectors(self, raw_results: list[RawResult]) -> list[Finding]:
        return []
