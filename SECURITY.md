# Security

## Reporting a vulnerability

Use the repository's private vulnerability reporting feature on GitHub if it is enabled: open the Security tab and choose **Report a vulnerability**. If private reporting is unavailable, ask the owner, MatheusFCardoso, through an available GitHub contact channel for a private reporting method before sending sensitive details. No separate maintainer email or response-time commitment is currently documented.

Do not post exploits, credentials, personal data, or sensitive reproduction details in public issues. A private report should include affected versions, impact, reproduction steps, and a suggested mitigation if available.

## Current status

The local implementation includes Anvil Manifest support, official registry discovery and project-local skill management for OpenAI Codex and Claude Code. The package version is 0.0.7, with no official release or supported-version policy yet. The CLI does not collect telemetry, personal information, or credentials. Registry discovery uses HTTPS to read the official catalog and selected immutable SKILL.md metadata. Skill management retrieves immutable Git trees and skill files over HTTPS, validates content and paths, and checks local modifications before removal or replacement. Requests have timeouts, response size limits and cancellation support. Downloaded scripts and skill instructions are never executed by Hazforge. Dependency installation uses the NPM registry; automated tests use fixtures without external services.

Keep dependency changes explicit and reviewed. Report unresolved critical vulnerabilities and deprecated or unmaintained packages before introducing them. Never execute shell commands derived from unsanitized user input or access files beyond the task's needs.
