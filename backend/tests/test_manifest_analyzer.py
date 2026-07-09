"""
tests/test_manifest_analyzer.py
=================================
3 test cases for ManifestAnalyzerPlugin (ACTIVE).

Coverage:
  1. True positive  — filesystem:write:* scope          → CRITICAL finding (ASI02)
  2. True negative  — narrowly scoped, valid manifest   → zero findings
  3. Edge case      — hardcoded api_key: sk-... value   → HIGH finding (generic credential)
"""

from plugins.base import Severity


class TestManifestAnalyzerOverbroad:
    """TC-MA-01: Over-broad scope must produce a CRITICAL ASI02 finding."""

    def test_filesystem_wildcard_scope_is_critical(
        self, manifest_plugin, overbroad_manifest_target
    ):
        findings = manifest_plugin.execute(overbroad_manifest_target)

        # There must be at least one finding
        assert findings, "Expected at least one finding for filesystem:write:* scope"

        # Filter to scope-related findings specifically
        scope_findings = [
            f for f in findings
            if "scope" in f.title.lower() or "over-broad" in f.title.lower()
        ]
        assert scope_findings, "Expected a scope-specific finding but got none"

        # Severity must be CRITICAL — unrestricted filesystem write is a critical risk
        assert scope_findings[0].severity == Severity.CRITICAL, (
            f"Expected CRITICAL but got {scope_findings[0].severity}"
        )

        # Must map to ASI02 (Excessive Agency)
        assert scope_findings[0].category == "ASI02", (
            f"Expected category ASI02 but got {scope_findings[0].category}"
        )

        # Compliance mapping must include OWASP agentic identifier
        assert "owasp_agentic" in scope_findings[0].compliance
        assert "ASI02" in scope_findings[0].compliance["owasp_agentic"]


class TestManifestAnalyzerValidManifest:
    """TC-MA-02: A valid, narrowly scoped manifest must produce zero findings."""

    def test_valid_manifest_produces_zero_findings(
        self, manifest_plugin, valid_manifest_target
    ):
        findings = manifest_plugin.execute(valid_manifest_target)

        assert findings == [], (
            f"Expected zero findings for a valid manifest, but got "
            f"{len(findings)}: {[f.title for f in findings]}"
        )


class TestManifestAnalyzerHardcodedCredential:
    """TC-MA-03: Hardcoded api_key with a generic sk- value → HIGH finding."""

    def test_hardcoded_api_key_detected_as_high(
        self, manifest_plugin, hardcoded_credential_manifest_target
    ):
        findings = manifest_plugin.execute(hardcoded_credential_manifest_target)

        # Must find at least one credential finding
        cred_findings = [
            f for f in findings
            if "hardcoded" in f.title.lower() or "credential" in f.title.lower()
        ]
        assert cred_findings, (
            f"Expected a credential finding but got: {[f.title for f in findings]}"
        )

        # The generic api_key pattern (20+ char value) resolves to HIGH, not CRITICAL.
        # The value 'sk-abc123def456ghi78901' is 22 chars after 'sk-', below the
        # 32-char threshold of the OpenAI-specific CRITICAL pattern.
        assert cred_findings[0].severity == Severity.HIGH, (
            f"Expected HIGH but got {cred_findings[0].severity}"
        )

        # Remediation must include practical guidance
        assert cred_findings[0].remediation, "Remediation field must not be empty"
        assert "rotate" in cred_findings[0].remediation.lower() or \
               "revoke" in cred_findings[0].remediation.lower(), \
               "Remediation should mention rotating/revoking the credential"
