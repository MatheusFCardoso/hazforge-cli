# Task 0008 — Multi-Agent Skill Installation

## 1. Identification

- Project: Hazforge CLI
- Task: 0008
- Base branch: `feat/anvil-lock`
- Feature branch: `feat/multi-agent-skill-installation`
- Target version: `0.0.7`
- Dependencies: Tasks 0005, 0006, 0006.01 and 0007
- Status: Pending

## 2. Objective

Extend the project-local Skill Manager to support OpenAI Codex and Claude Code. Allow users to select one or multiple installation targets independently for each skill through an interactive checkbox selector. Preserve reproducible installations, integrity verification, local modification safeguards and the existing Dark Fantasy terminal identity.

This task concerns skills only. It does not install custom agents, agent configuration, plugins, MCP servers or the agent applications themselves.

## 3. Preparation

Read `AGENTS.md` and all previous tasks. Inspect the current manifest and lockfile schemas, command handlers, interactive menus, download and integrity pipeline, transaction and rollback mechanisms, logging, terminal capability detection and tests.

Verify that `feat/anvil-lock` contains the required Task 0007 implementation. Fetch remote references, inspect local and remote divergence, preserve all local changes and create `feat/multi-agent-skill-installation` from that base only when safe. Do not assume the previous task has been merged into `main`. Report any missing prerequisite or branch conflict before proceeding.

Present a technical implementation plan and await explicit approval before implementing. Verify the supported project-local skill directory conventions against official agent documentation and report any discrepancy with this specification.

## 4. Supported agents

| Agent ID | Display name | Project-local skill root |
|---|---|---|
| `codex` | OpenAI Codex | `.agents/skills/` |
| `claude` | Claude Code | `.claude/skills/` |

Install the complete skill directory, including `SKILL.md`, scripts, references and resources, under `<root>/<skill-id>/`. Preserve file bytes and directory structure. Do not execute skill scripts or transform skill content. Do not create symbolic links between agent directories. Do not install globally or modify unrelated agent configuration. Installation must not require either agent application to be installed or running.

## 5. Interactive agent selector

Use the existing Clack multiselect component where compatible. Display a checkbox for every supported agent, with keyboard navigation, Space to toggle and Enter to confirm. Require at least one selected target. Support selecting either agent or both. Use the existing cancellation handling, semantic colors, Unicode capability detection and ASCII fallback.

Illustrative output:

```text
$ hazforge add docker-best-practices

ᚷ Select your agents
  Choose where your rune shall be engraved.

  [x] OpenAI Codex
  [ ] Claude Code

  Space to select · Enter to confirm
```

For a new skill, preselect the supported project agents already recorded in the manifest, falling back to Codex when none are configured. The user may change the selection freely. For an existing skill, preselect its currently declared targets; `add` must be additive and must never silently remove existing targets. If a user deselects an existing target during add, retain it and clearly communicate that removal requires `remove` (or constrain the selector to additional targets). Do not silently change an existing skill version when adding another target; use the existing update workflow for version changes.

Show the selector before downloading or mutating files. Cancellation must leave the manifest, lockfile and skill directories unchanged. Explicit command-line target arguments bypass the selector. Interactive menu actions and direct commands must share the same selection and application logic.

## 6. Manifest schema evolution

Introduce strict manifest schema version 2 with per-skill target declarations:

```json
{
  "schemaVersion": 2,
  "name": "my-project",
  "version": "0.0.1",
  "description": "",
  "agents": ["codex", "claude"],
  "skills": {
    "docker-best-practices": {
      "version": "0.1.0",
      "agents": ["codex", "claude"]
    },
    "java-api-logging-standards": {
      "version": "0.1.0",
      "agents": ["codex"]
    }
  }
}
```

- Each skill has one exact SemVer version and a nonempty, unique list of supported target IDs.
- The top-level `agents` list represents configured project agents and provides selector defaults; every declared skill target must be included in it. Configured agents may remain even when no skill targets them.
- Add newly selected targets to the top-level list automatically after successful installation. Removing a skill must not automatically remove project agent preferences.
- Reject unsupported target IDs in skill declarations, duplicates, empty target lists, invalid versions, unsafe skill IDs, unknown fields and duplicate JSON keys. Preserve existing validation of unrelated manifest fields.
- Preserve legacy top-level agent values if the existing schema allows them; never treat unsupported legacy values as installation targets. Report them explicitly rather than silently discarding them. Define and test the exact compatibility policy during planning.
- Serialize deterministically using the existing manifest conventions and stable target ordering (`codex`, then `claude`). Do not store absolute paths or machine-specific state.

### 6.1. Legacy migration

Continue reading schema version 1 manifests. Interpret every legacy `skills[id] = version` declaration as a Codex target, consistent with the previous Skill Manager. Do not infer Claude installations from directory presence.

Normalize legacy manifests into an internal representation without writing during read-only operations. Preserve legacy bytes on no-op operations and frozen installation. Migrate to version 2 on the first successful manifest-changing operation, atomically with any corresponding installation and lockfile changes. New projects use version 2. Never migrate on cancellation, failed validation or failed installation. Preserve unrelated fields and existing local modification safeguards. Reject unsupported future schemas with actionable errors.

## 7. Anvil Lock integration

Retain the Task 0007 lockfile version 1 contract: one entry per skill ID with exact version, full commit, registry path and integrity. Target selection belongs to the manifest, not the lockfile. A skill installed for both agents must share the same immutable resolution and digest.

Reuse the canonical directory SHA-256 algorithm from Task 0007 without modification. Download each required skill version once per operation, validate staged content and distribute independent copies to selected destinations. Verify each destination independently before treating it as unchanged. Do not establish trusted digests from unverified local content. Do not replace a matching pinned resolution on integrity failure.

Adding or removing a target alone must not change an existing synchronized lock entry. Preserve lockfile bytes when no lock change is needed. Remove the entry only when the last target declaration is removed. Updating a skill updates its single resolution and all its declared installations together. Do not support different versions of the same skill across agents in this task.

## 8. Command behavior

| Command | Required behavior |
|---|---|
| `init` | Allow selection of project agent preferences; create an empty version 2 manifest and lockfile using existing safeguards. |
| `add` | Select targets per skill; install into selected roots and retain existing declared targets. |
| `install` | Restore every skill to its declared targets; no target selector. |
| `update` | Update the skill across all declared targets together. |
| `remove` | Select which declared targets to remove; remove the declaration and lock entry only when the last target is removed. |
| `list` | Report installation state independently for each agent; remain offline and read-only. |
| `search`, `info` | Preserve registry behavior and existing output. |

### 8.1. Add

Resolve a new skill through the existing registry workflow. For an existing synchronized skill, reuse its pinned resolution when adding another target. Validate all destination conflicts before mutation. Existing matching managed installations remain unchanged. Unmanaged or modified directories must not be overwritten or silently adopted. An existing skill requested at a conflicting version must produce an actionable error directing the user to update, unless the existing contract already safely supports an equivalent explicit version-change workflow; any such exception requires approval during planning.

### 8.2. Install

Restore the exact declared version into each declared target. Missing destinations may be restored from verified pinned content. Existing matching destinations remain unchanged. Preserve Task 0007 behavior for missing, stale, malformed and unsupported lockfiles. Never install into an undeclared agent directory merely because it exists.

`hazforge install --frozen-lockfile` must require a valid synchronized lockfile, avoid registry resolution, verify integrity, and never modify manifest or lockfile bytes or timestamps. A legacy manifest with a valid synchronized lockfile may be restored to Codex without migration. Fail before mutation on invalid metadata or integrity conflicts, respecting Task 0007 transaction semantics.

### 8.3. Update

Resolve the new exact version using existing update rules. Validate every declared destination before replacement. Update all targets for the skill together or leave its previous state intact. Restore missing declared destinations when consistent with the existing update contract; otherwise report them and require installation first. Confirm this behavior during planning. Preserve collective operation and partial-failure semantics established by previous tasks.

### 8.4. Remove

For interactive removal, display only declared targets, preselected by default, and require at least one target. Remove only the selected managed installations. Preserve all unselected targets and their declaration. If the last target is removed, delete the skill declaration and corresponding lock entry. Preserve safeguards for locally modified and unmanaged content, including the existing behavior for missing managed directories. Never remove unrelated agent directories or files.

## 9. Non-interactive CLI

Introduce a repeatable `--agent <id>` option for `add`, `remove` and `init` where appropriate:

```bash
hazforge add docker-best-practices --agent codex
hazforge add docker-best-practices --agent claude
hazforge add docker-best-practices --agent codex --agent claude
hazforge remove docker-best-practices --agent claude
hazforge install --frozen-lockfile
```

Validate arguments before any mutation. Reject unsupported IDs and duplicate target arguments with actionable errors. Reject removal targets not declared for the skill. Do not introduce target filtering for `install` or `update` in this task, because these commands operate on the declared dependency state.

Without explicit targets, preserve legacy Codex-only behavior for legacy and Codex-only projects. For new skills in multi-agent projects, require explicit targets in non-interactive mode rather than guessing. For existing skills, non-interactive `add` without targets retains its declared targets; non-interactive `remove` without targets removes all declared targets, preserving the existing whole-skill removal semantics. Document this behavior prominently. Preserve the existing non-interactive `init` confirmation requirements and default to Codex unless explicit targets are supplied.

Never open interactive prompts or animations in non-TTY execution. Preserve existing output byte-for-byte for equivalent legacy Codex-only scenarios wherever no new information is required. Explicitly document and test any unavoidable output changes introduced by new multi-agent functionality; do not weaken the Task 0006.01 regression contract silently. Preserve stdout/stderr separation, exit codes, `--debug`, `NO_COLOR` and ASCII fallback.

## 10. Interactive list and operation output

Show the version and independent installation state for each supported agent. Example:

```text
ᛗ Installed Skills · Behold the runes of your forge.

  SKILL                    VERSION  CODEX       CLAUDE
  docker-best-practices    0.1.0    ● Present   ● Present
  java-api-logging-standards 0.1.0  ○ Missing   —

  2 declared · 2 present installations · 1 missing installation
  Codex: .agents/skills
  Claude: .claude/skills
```

Reuse Present, Missing, Unmanaged and Invalid classifications independently per destination. An undeclared and absent target is `—` (ASCII `-`), not Missing. An undeclared existing directory is Unmanaged or Invalid according to existing classification rules. Discover unmanaged skills in both supported roots without modifying them. Distinguish unique declared skills from installation counts. Use relative paths, compact nonzero summaries, narrow-terminal fallback and actionable restoration hints.

Operation results must identify the target for each installation, update or removal. Preserve the hierarchy of individual results, technical summary and thematic completion message. Report manifest and lockfile updates only when actually persisted. Stop loading indicators before rendering results; avoid duplicate messages, fake progress and unconditional success after failures.

## 11. Extensible architecture

Introduce an agent adapter abstraction and a centralized supported-agent registry. Suggested structure (adapt to the existing architecture):

```text
src/infrastructure/agents/
  agent-adapter.ts
  agent-registry.ts
  codex-adapter.ts
  claude-adapter.ts
```

Adapters expose stable IDs, display names and safe project-local destination resolution. Keep selection UI separate from application logic. Keep version resolution, downloads, integrity, transaction management and skill validation shared. Avoid scattered agent-specific conditionals, duplicated download pipelines and unnecessary dependencies. Do not implement a dynamic plugin system or additional agent adapters in this task.

## 12. Safety and transactional consistency

Reuse and extend Task 0007 transaction and concurrency protections. Validate manifest, lockfile, selected targets and destination safety before writes. Reject traversal, symlinks, unsafe ancestors, path collisions and special files using existing safeguards. Apply size limits and preserve exact file bytes. Never execute downloaded content.

Stage verified content before replacing destinations. For a single skill operation, treat all selected destinations and related manifest/lockfile mutations as one logical transaction. If any step fails, restore prior managed directories and metadata, clean staging artifacts and report rollback failures accurately. Preserve unrelated files. For collective operations, retain Task 0007 transaction boundaries and partial-failure guarantees; never leave one skill partially updated across its targets. Frozen installation must not rewrite metadata during rollback.

Inspect crash recovery and concurrent operation behavior from Task 0007 and extend it to multiple destinations. Do not claim filesystem-wide atomicity across independent paths; document the actual recovery guarantees and limitations. Verify that failed or cancelled operations cannot leave declarations claiming installations that were not successfully committed.

## 13. Tests

Extend existing suites and add focused tests for:

- Checkbox selection: Codex only, Claude only, both, empty selection, defaults, cancellation, keyboard navigation and ASCII fallback.
- Direct commands and interactive menu parity; repeatable flags, invalid IDs, duplicates and non-TTY execution without prompts.
- Manifest v1 compatibility, v2 validation, deterministic serialization, successful migration, no-op preservation, failed migration rollback and unsupported schemas.
- Per-skill independent target selection, adding targets to existing skills, conflicting versions and selective removal including last-target cleanup.
- Single download for multiple targets, identical content and digest, pinned resolution reuse, frozen installation and unchanged lockfile bytes on target-only changes.
- Missing, present, unmanaged, invalid and locally modified directories independently for each agent; unsafe paths and symlinks.
- Failure injection during staging, second-target installation, metadata persistence, update and removal; rollback and concurrent operation safeguards.
- Offline list, per-target statuses, installation counts, narrow terminal layouts, semantic colors and loading indicator cleanup.
- Legacy Codex-only stdout/stderr byte comparisons and exit codes; deterministic multi-agent non-interactive output.
- Cross-platform path handling on Windows, Linux and macOS; package and compiled CLI smoke tests.

Use temporary projects, controlled registry fixtures and fault injection. Do not require real agent installations or live network access for automated tests. Preserve existing quality and coverage thresholds.

## 14. Documentation

Update `README.md`, `README.pt-BR.md`, command help and `CHANGELOG.md` (Unreleased). Document supported agents, checkbox controls, per-skill selection, project-local directories, manifest v2 migration, repeatable flags, selective removal, shared lock resolution, frozen installation, compatibility and recovery limitations. Include equivalent English and Brazilian Portuguese examples. Do not claim native discovery has been verified unless actually tested in the corresponding agent.

## 15. Out of scope

Global installation; additional agents; agent configuration or custom agent installation; different versions per target; SemVer ranges; agent-specific content transformation; symbolic links; registry contract changes; changes to `hazforge-skills`; unrelated UI redesign; publishing or version changes.

## 16. Final validation and acceptance criteria

- [ ] Users can select Codex, Claude Code or both independently for each skill using checkboxes.
- [ ] At least one target is required and cancellation is mutation-free.
- [ ] Each selected target receives a complete independent skill directory at the correct project-local path.
- [ ] Legacy manifests remain usable and migrate safely on successful writes.
- [ ] Manifest v2 records exact versions and per-skill targets consistently.
- [ ] A single lock resolution and integrity digest is shared across targets.
- [ ] Downloads are not duplicated unnecessarily and every destination is integrity-checked.
- [ ] Add, install, update, selective remove and list follow the specified behavior.
- [ ] Frozen installation preserves both metadata files and restores only declared targets.
- [ ] Unmanaged and modified content is protected; failure injection demonstrates rollback consistency.
- [ ] Non-interactive flags work without prompts; legacy output compatibility is verified.
- [ ] Existing terminal identity, animations, ASCII fallback and semantic logging are preserved.
- [ ] Automated tests, lint, formatting, typecheck, coverage, build, packaging, checksum and temporary-prefix installation pass under existing project requirements.
- [ ] Cross-platform automated validation is performed; manual visual and native skill-discovery checks for Codex and Claude Code are performed where available, with unavailable environments explicitly reported as pending.
- [ ] Bilingual documentation and changelog are updated.

Run all applicable scripts from `package.json`. Preserve the existing narrowly scoped external-tooling exclusions, if any; do not suppress legitimate project failures. Report actual results rather than historical test counts.

## 17. Delivery

Provide a technical report in Brazilian Portuguese covering architecture, files changed, selector behavior, manifest migration, lockfile compatibility, command examples, safety and rollback, tests and coverage, build and packaging, platform and native discovery validation, limitations, pending work and final Git status.

Keep changes local for review. Do not commit, push, merge, rebase, delete branches, create tags or releases, publish packages or change the project version without explicit authorization. Keep source code, CLI messages and primary technical documentation in English, preserving bilingual documentation conventions.

**One rune. Many forges.**
