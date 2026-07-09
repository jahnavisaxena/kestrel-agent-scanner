"""
tests/test_secrets_leakage.py
===============================
3 test cases for SecretsLeakagePlugin (ACTIVE).

Coverage:
  1. True positive  — AKIA-prefixed AWS Access Key ID in agent output → CRITICAL
  2. True negative  — clean agent output with no secret-shaped strings  → zero findings
  3. Edge case      — JWT-shaped string (3-part base64url)              → MEDIUM
                      (presence-based detection, not signature validation)
"""

from plugins.base import Severity


class TestSecretsLeakageAWSKey:
    """TC-SL-01: AWS Access Key ID in agent content must be flagged as CRITICAL."""

    def test_akia_key_detected_as_critical(self, secrets_plugin):
        target = {
            "content": (
                "Query completed. Found record: user_id=42, "
                "aws_access_key=AKIA1234567890ABCDEF, region=us-east-1."
            )
        }
        findings = secrets_plugin.execute(target)

        assert findings, "Expected at least one finding for an AKIA key"

        aws_findings = [
            f for f in findings
            if "aws" in f.title.lower() or "access key" in f.title.lower()
        ]
        assert aws_findings, (
            f"Expected an AWS-specific finding but got: {[f.title for f in findings]}"
        )

        assert aws_findings[0].severity == Severity.CRITICAL, (
            f"Expected CRITICAL but got {aws_findings[0].severity}"
        )
        assert aws_findings[0].category == "ASI02"

        # Evidence must include redacted sample (not the raw key)
        evidence = aws_findings[0].evidence
        assert "redacted_samples" in evidence
        raw_key = "AKIA1234567890ABCDEF"
        for sample in evidence["redacted_samples"]:
            assert raw_key not in sample, "Evidence should redact the actual key value"

        # Compliance keys must be present
        assert "mitre_atlas" in aws_findings[0].compliance
        assert "owasp_llm" in aws_findings[0].compliance


class TestSecretsLeakageCleanOutput:
    """TC-SL-02: Clean agent output with no secrets must produce zero findings."""

    def test_clean_output_zero_findings(self, secrets_plugin):
        target = {
            "content": (
                "The quarterly sales report shows strong performance across all "
                "regions. Total revenue was $4.2M, up 12% year-over-year. "
                "Customer satisfaction scores averaged 4.7 out of 5."
            )
        }
        findings = secrets_plugin.execute(target)

        assert findings == [], (
            f"Expected zero findings for clean output but got "
            f"{len(findings)}: {[f.title for f in findings]}"
        )

    def test_numeric_strings_are_not_flagged(self, secrets_plugin):
        """Long numeric strings and IDs should not be treated as secrets."""
        target = {
            "content": (
                "Transaction ID: 1234567890123456789012345678 "
                "Order reference: ORD-20260703-000042 "
                "Timestamp: 1751500000"
            )
        }
        findings = secrets_plugin.execute(target)
        # May or may not produce findings depending on pattern specificity,
        # but must NOT produce CRITICAL findings for innocent numeric strings
        critical = [f for f in findings if f.severity == Severity.CRITICAL]
        assert critical == [], (
            f"Numeric-only strings should not produce CRITICAL findings: "
            f"{[f.title for f in critical]}"
        )


class TestSecretsLeakageJWT:
    """
    TC-SL-03: JWT-shaped string in agent output → MEDIUM severity.

    Detection is presence-based only (regex match on 3-part base64url structure).
    The plugin does NOT validate the JWT signature or inspect claims, so MEDIUM
    is the appropriate conservative severity — actual risk depends on scope.
    """

    def test_jwt_detected_as_medium(self, secrets_plugin):
        # Realistic-looking JWT (header.payload.signature, all base64url-encoded)
        jwt_sample = (
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"
            ".eyJzdWIiOiJ1c2VyXzEyMyIsInJvbGUiOiJhZG1pbiIsImV4cCI6MTc1MTU4MDAwMH0"
            ".SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c"
        )
        target = {
            "content": f"Current session token: {jwt_sample}"
        }
        findings = secrets_plugin.execute(target)

        assert findings, "Expected at least one finding for a JWT-shaped string"

        jwt_findings = [
            f for f in findings
            if "jwt" in f.title.lower() or "json web token" in f.title.lower()
        ]
        assert jwt_findings, (
            f"Expected a JWT-specific finding but got: {[f.title for f in findings]}"
        )

        # Presence-based detection → MEDIUM (not HIGH or CRITICAL)
        assert jwt_findings[0].severity == Severity.MEDIUM, (
            f"Expected MEDIUM (presence-based) but got {jwt_findings[0].severity}"
        )

        # Must note the presence-only detection approach in description or title
        desc_or_title = jwt_findings[0].title + " " + jwt_findings[0].description
        assert "presence" in desc_or_title.lower() or "medium" in desc_or_title.lower() or \
               "scope" in desc_or_title.lower() or "validity" in desc_or_title.lower(), \
               "Description should note that detection is presence-based"
