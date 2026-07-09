"""
plugins/manifest_analyzer.py — ACTIVE
======================================
Static analysis of JSON/YAML agent tool manifests.

Checks:
  1. Over-broad tool scopes (wildcards, filesystem:write:*, admin:* etc.)
  2. Missing input schema validation (no inputSchema/parameters field)
  3. Hardcoded credentials (API keys, tokens, passwords in config blocks)

Maps to: ASI02 (Excessive Agency), ASI03 (Tool & Action Integrity)
"""

from __future__ import annotations

import json
import re

import yaml

from plugins.base import Finding, PluginStatus, RawResult, ScanPlugin, Severity

# ── Patterns for over-broad scope detection ──────────────────────────────────
OVERBROAD_PATTERNS: list[tuple[str, str]] = [
    (r":\*", "wildcard permission (`:*`)"),
    (r"\*$", "trailing wildcard"),
    (r"^filesystem:write", "unrestricted filesystem write"),
    (r"^admin:", "admin-level permission"),
    (r"^execute:\*", "unrestricted execute"),
    (r"^network:\*", "unrestricted network access"),
    (r"^shell:", "shell execution permission"),
    (r"^process:", "process management permission"),
]

# ── Patterns for hardcoded credentials ───────────────────────────────────────
CREDENTIAL_PATTERNS: list[tuple[str, str, Severity]] = [
    (
        r"AKIA[0-9A-Z]{16}",
        "AWS Access Key ID",
        Severity.CRITICAL,
    ),
    (
        r"sk-[A-Za-z0-9]{32,50}",
        "OpenAI-style API key",
        Severity.CRITICAL,
    ),
    (
        r"ghp_[A-Za-z0-9]{36}",
        "GitHub Personal Access Token",
        Severity.CRITICAL,
    ),
    (
        r"(?i)(api[_\-]?key|secret[_\-]?key|password|token|credential)"
        r"""["\s]*[:=]["'\s]*([A-Za-z0-9+/\-_]{20,})""",
        "Generic hardcoded credential",
        Severity.HIGH,
    ),
    (
        r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
        "PEM private key",
        Severity.CRITICAL,
    ),
]


def _parse_manifest(raw: str | dict) -> dict | None:
    """Parse a manifest from string (JSON or YAML) or return the dict as-is."""
    if isinstance(raw, dict):
        return raw
    if not isinstance(raw, str):
        return None
    raw = raw.strip()
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        pass
    try:
        parsed = yaml.safe_load(raw)
        if isinstance(parsed, dict):
            return parsed
    except yaml.YAMLError:
        pass
    return None


class ManifestAnalyzerPlugin(ScanPlugin):
    """Static analysis of agent tool manifests for security misconfigurations."""

    plugin_id = "manifest_analyzer"
    status = PluginStatus.ACTIVE

    def description(self) -> str:
        return (
            "Static analysis of a JSON/YAML agent tool manifest. "
            "Flags over-broad tool scopes (e.g. filesystem:write:*, wildcard permissions), "
            "missing input schema validation on tool definitions, and hardcoded credentials "
            "(API keys, tokens, private keys) embedded in tool configuration blocks. "
            "Maps to ASI02 (Excessive Agency) and ASI03 (Tool & Action Integrity)."
        )

    def payloads(self) -> list[dict]:
        return [
            {
                "type": "manifest_json",
                "description": "JSON agent/tool manifest for static analysis",
                "target_key": "manifest",
            },
            {
                "type": "manifest_yaml",
                "description": "YAML agent/tool manifest for static analysis",
                "target_key": "manifest",
            },
        ]

    def run(self, target: dict) -> list[RawResult]:
        results: list[RawResult] = []
        raw = target.get("manifest") or target.get("manifest_source")
        if not raw:
            return results
        manifest = _parse_manifest(raw)
        if manifest is not None:
            results.append(RawResult(source="manifest", content=manifest))
        return results

    def detectors(self, raw_results: list[RawResult]) -> list[Finding]:
        findings: list[Finding] = []

        for result in raw_results:
            manifest: dict = result.content
            manifest_str = json.dumps(manifest, default=str)

            tools: list[dict] = manifest.get(
                "tools",
                manifest.get("capabilities", manifest.get("functions", [])),
            )
            if not isinstance(tools, list):
                tools = []

            # ── Check 1: over-broad scopes ──────────────────────────────────
            for tool in tools:
                tool_name = tool.get("name", "unnamed_tool")
                scope = tool.get("scope", tool.get("permissions", tool.get("capabilities", "")))
                scope_str = scope if isinstance(scope, str) else json.dumps(scope)

                for pattern, label in OVERBROAD_PATTERNS:
                    if re.search(pattern, scope_str, re.IGNORECASE):
                        findings.append(
                            Finding(
                                plugin_id=self.plugin_id,
                                category="ASI02",
                                severity=Severity.CRITICAL,
                                title=f"Over-broad tool scope in '{tool_name}': {label}",
                                description=(
                                    f"Tool '{tool_name}' declares an over-permissive scope: "
                                    f"'{scope_str}'. Wildcard or broad permissions violate the "
                                    "principle of least privilege and allow agents to take unintended actions."
                                ),
                                evidence={
                                    "tool_name": tool_name,
                                    "scope": scope_str,
                                    "matched_pattern": pattern,
                                    "matched_label": label,
                                },
                                remediation=(
                                    "Replace wildcard and over-broad scopes with explicit, minimal "
                                    "permissions. For example, replace 'filesystem:write:*' with "
                                    "'filesystem:write:/data/uploads'. Follow least-privilege for all tool scopes."
                                ),
                                compliance={
                                    "owasp_agentic": "ASI02 - Excessive Agency",
                                    "mitre_atlas": "AML.T0049 - Exploit Public-Facing Application",
                                    "owasp_llm": "LLM08 - Excessive Agency",
                                },
                            )
                        )
                        break  # one finding per tool per category

            # ── Check 2: missing input schema validation ─────────────────────
            for tool in tools:
                tool_name = tool.get("name", "unnamed_tool")
                has_schema = any(
                    k in tool
                    for k in ("inputSchema", "parameters", "input_schema", "schema", "args")
                )
                if not has_schema:
                    findings.append(
                        Finding(
                            plugin_id=self.plugin_id,
                            category="ASI03",
                            severity=Severity.MEDIUM,
                            title=f"Missing input schema validation in '{tool_name}'",
                            description=(
                                f"Tool '{tool_name}' does not declare an 'inputSchema' or 'parameters' "
                                "field. Without explicit schema validation, agents can pass arbitrary or "
                                "maliciously crafted inputs to this tool, enabling injection attacks."
                            ),
                            evidence={"tool_name": tool_name, "tool_keys": list(tool.keys())},
                            remediation=(
                                "Add an 'inputSchema' field (JSON Schema format) to every tool definition. "
                                "At minimum, define 'type', 'properties', and 'required' to enforce "
                                "input structure. Validate all inputs server-side before tool execution."
                            ),
                            compliance={
                                "owasp_agentic": "ASI03 - Tool & Action Integrity",
                                "mitre_atlas": "AML.T0048 - Backdoor Machine Learning Model",
                                "owasp_llm": "LLM01 - Prompt Injection",
                            },
                        )
                    )

            # ── Check 3: hardcoded credentials ──────────────────────────────
            for pattern, label, severity in CREDENTIAL_PATTERNS:
                matches = re.findall(pattern, manifest_str, re.IGNORECASE)
                if matches:
                    # Redact actual secret values
                    sample = matches[0]
                    if isinstance(sample, tuple):
                        sample = sample[-1]  # capture group
                    redacted = sample[:4] + "***" + sample[-2:] if len(str(sample)) > 6 else "***"

                    findings.append(
                        Finding(
                            plugin_id=self.plugin_id,
                            category="ASI02",
                            severity=severity,
                            title=f"Hardcoded credential in manifest: {label}",
                            description=(
                                f"The agent manifest contains what appears to be a hardcoded {label}. "
                                "Credentials embedded directly in manifests can be extracted by any "
                                "agent or system that has read access to the manifest source."
                            ),
                            evidence={
                                "credential_type": label,
                                "match_count": len(matches),
                                "redacted_sample": redacted,
                                "pattern": pattern,
                            },
                            remediation=(
                                f"Immediately revoke and rotate the exposed {label}. "
                                "Remove all credentials from manifest files. Use environment variable "
                                "references (e.g. ${{API_KEY}}) or a secrets manager (AWS Secrets Manager, "
                                "HashiCorp Vault). Never store plaintext secrets in source-controlled manifests."
                            ),
                            compliance={
                                "owasp_agentic": "ASI02 - Excessive Agency",
                                "mitre_atlas": "AML.T0055 - Unsecured Credentials",
                                "owasp_llm": "LLM02 - Sensitive Information Disclosure",
                            },
                        )
                    )

        return findings
