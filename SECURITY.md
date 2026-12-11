# Security

## Reporting a vulnerability

Use the repository's private vulnerability reporting feature on GitHub if it is enabled: open the Security tab and choose **Report a vulnerability**. If private reporting is unavailable, ask the owner, MatheusFCardoso, through an available GitHub contact channel for a private reporting method before sending sensitive details. No separate maintainer email or response-time commitment is currently documented.

Do not post exploits, credentials, personal data, or sensitive reproduction details in public issues. A private report should include affected versions, impact, reproduction steps, and a suggested mitigation if available.

## Current status

Version 0.0.3 includes Anvil Manifest support and read-only official registry discovery, with no official release or supported-version policy yet. The CLI does not collect telemetry, personal information, or credentials. Registry discovery uses HTTPS to read the official catalog and selected immutable SKILL.md metadata, with timeouts, response size limits and validation. Dependency installation uses the NPM registry; automated tests use fixtures without external services.

Keep dependency changes explicit and reviewed. Report unresolved critical vulnerabilities and deprecated or unmaintained packages before introducing them. Never execute shell commands derived from unsanitized user input or access files beyond the task's needs.
