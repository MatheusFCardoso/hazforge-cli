# Task 0003.01 — Terminal Visual Enhancement

## 1. Identification

- **Project:** Hazforge CLI
- **Parent task:** 0003 — Anvil Manifest
- **Subtask:** 0003.01
- **Feature:** Terminal Visual Enhancement
- **Branch:** `feat/anvil-manifest`
- **Target version:** `0.0.2`
- **Status:** Pending

## 2. Objective

Enhance the Hazforge CLI terminal interface by establishing a distinctive visual identity inspired by Dark Fantasy, medieval blacksmithing, Norse mythology, ancient runes, fire, and forged steel.

The interface must feel like entering a mystical forge while maintaining a professional, minimalist, readable, and functional developer experience.

This subtask complements Task 0003 and must not expand its business functionality.

## 3. Visual Direction

The visual identity must draw inspiration from:

- Dark Fantasy aesthetics.
- Medieval blacksmithing.
- Norse mythology.
- Elder Futhark runes.
- Ancient inscriptions.
- Forged steel.
- Embers, fire, and molten metal.
- Gothic and medieval typography.

Avoid excessive visual decoration, generic cyberpunk aesthetics, and unnecessary visual noise.

The interface must remain recognizable as Hazforge.

## 4. Banner Redesign

Replace the existing ANSI Shadow banner font with a typography style that resembles Dark Fantasy, Gothic, Blackletter, or medieval lettering.

Evaluate available FIGlet fonts, including:

- Gothic.
- Fraktur.
- Blackletter.
- Other suitable medieval-inspired fonts.

If the existing FIGlet fonts do not provide satisfactory results, evaluate creating a custom ASCII banner or a bundled FIGlet font.

The banner must:

- Display the name `HAZFORGE`.
- Preserve readability.
- Maintain consistent proportions.
- Use the existing warm color identity.
- Work across supported operating systems.
- Avoid requiring users to install system fonts.
- Avoid downloading fonts at runtime.

Present at least three banner variations for review before selecting the final design.

Do not introduce assets with incompatible licensing.

## 5. Decorative Border

Introduce a decorative border surrounding the startup banner.

The border should contain:

- The Hazforge title.
- The existing slogan.
- The current CLI version.
- Decorative Norse runes.
- Minimal medieval-inspired ornaments.

Use terminal-compatible Unicode box-drawing characters when supported.

Example:

```text
╔══════════════════════════════════════════════╗
║             ᚠ ━━━ ᛟ ━━━ ᛏ                   ║
║                                              ║
║              H A Z F O R G E                 ║
║                                              ║
║       Forge your development workflow.       ║
║                                              ║
║              ᚺ ᚨ ᛉ ᚠ ᛟ ᚱ ᚷ ᛖ              ║
║                   v0.0.2                     ║
╚══════════════════════════════════════════════╝
```

This example represents the intended composition, not the final typography.

The border must dynamically adapt to the banner dimensions and terminal width.

Ensure proper alignment when ANSI escape sequences and Unicode characters are present.

## 6. Norse Runes

Introduce decorative runes inspired by the Elder Futhark alphabet.

Suggested characters:

- `ᚠ` — Fehu
- `ᚢ` — Uruz
- `ᚦ` — Thurisaz
- `ᚨ` — Ansuz
- `ᚱ` — Raidho
- `ᚲ` — Kenaz
- `ᛏ` — Tiwaz
- `ᛟ` — Othala

Use runes as decorative elements rather than replacements for functional text.

Runic compositions should remain balanced, minimal, and consistent with the visual identity.

Do not claim historical translations or meanings unless verified.

Avoid compositions associated with modern extremist symbolism.

Provide ASCII alternatives for terminals that cannot render Unicode correctly.

## 7. Color Palette

Preserve the existing Hazforge orange identity while introducing complementary forge-inspired colors.

Suggested palette:

| Color | Hex | Purpose |
|---|---|---|
| Molten Gold | `#FFCA79` | Highlights |
| Forge Orange | `#FF8C00` | Primary identity |
| Ember Orange | `#DF792E` | Secondary elements |
| Infernal Red | `#8C3018` | Gradient transitions |
| Ancient Bronze | `#BD783B` | Borders and ornaments |
| Forged Steel | `#A8A29E` | Secondary text |
| Ash Gray | `#78716C` | Muted information |

Centralize all visual tokens within the existing UI theme.

Do not hardcode colors throughout commands or application modules.

Preserve support for `NO_COLOR`.

## 8. Anvil Initialization Experience

Enhance the visual presentation of `hazforge init` without changing its business rules.

Replace generic initialization headings with forge-inspired terminology.

Suggested heading:

```text
Awaken your anvil
```

Keep functional input labels clear:

- Project name.
- Project version.
- Description.

The interface must balance thematic immersion with usability.

Do not replace essential technical terminology with ambiguous fantasy expressions.

## 9. Forge-Inspired Success Messages

After successfully creating `anvil.json`, display a clear technical confirmation followed by a short thematic phrase.

Primary confirmation:

```text
✔ anvil.json successfully forged.
```

Suggested thematic messages:

- The forge is lit. Your anvil awaits.
- Every legend begins with a single strike.
- From embers, greatness rises.
- The anvil awakens. Let the forging begin.
- Steel is shaped by fire. Legends are shaped by purpose.
- The first strike has been made.
- Your forge stands ready.
- The flames have answered your call.
- What begins in fire shall endure in steel.
- The foundation of your legend has been forged.
- The embers burn. Your journey begins.
- A new forge rises from the ashes.

All phrases must be original, concise, and consistent with the Hazforge identity.

Centralize thematic messages in a dedicated UI module.

Allow randomized selection of a thematic phrase during successful interactive initialization.

Randomized behavior must be deterministic or injectable during automated tests.

Never display a success phrase before the manifest has been successfully persisted.

Do not display randomized decorative messages in CI or non-interactive environments.

## 10. Terminal Compatibility

The redesigned interface must support:

- Windows Terminal.
- PowerShell.
- macOS Terminal.
- Linux terminals.
- VS Code integrated terminal.
- Other compatible terminal emulators.

Preserve:

- `NO_COLOR` support.
- Non-interactive execution.
- CI execution.
- Dynamic terminal width handling.
- Existing cancellation behavior.
- Existing exit codes.
- Existing stdout and stderr conventions.
- Existing debug functionality.

Implement graceful degradation:

1. Full-color banner with decorative border and runes.
2. Monochrome banner with decorative border.
3. ASCII-compatible banner and border.
4. Plain-text Hazforge title for narrow terminals.

Do not assume Unicode glyph support can always be detected automatically.

Provide an appropriate ASCII fallback mechanism consistent with existing CLI conventions.

## 11. Architecture

Inspect and reuse the existing UI architecture.

Suggested responsibilities:

```text
src/ui/
├── banner.ts
├── border.ts
├── theme.ts
├── runes.ts
├── forge-messages.ts
└── prompts.ts
```

This structure is illustrative and must be adapted to the existing implementation.

Keep visual concerns isolated from application logic, domain rules, manifest validation, and filesystem operations.

Avoid unnecessary dependencies and speculative abstractions.

## 12. Testing

Implement or update tests covering:

- Banner rendering.
- Decorative border alignment.
- Unicode character width.
- ANSI escape sequence handling.
- Narrow terminal behavior.
- ASCII fallback.
- Monochrome rendering.
- `NO_COLOR` support.
- Non-interactive execution.
- CI execution.
- Thematic message selection.
- Successful manifest creation messages.
- Absence of success messages after failures.
- Cancellation behavior.
- Preservation of existing CLI functionality.

Ensure that decorative output does not break existing integration tests or machine-readable command output.

## 13. Documentation

Update the English and Brazilian Portuguese documentation when applicable.

Document:

- The redesigned visual identity.
- Updated terminal screenshots or previews.
- Terminal compatibility.
- Unicode limitations.
- ASCII fallback behavior.
- Anvil initialization experience.

Record the visual enhancements in the `Unreleased` section of `CHANGELOG.md`.

## 14. Out of Scope

Do not implement:

- New business commands.
- Changes to the Anvil Manifest contract.
- Skill management.
- Registry integration.
- Audio effects.
- Animated loading screens.
- External font downloads.
- Graphical desktop interfaces.
- Custom terminal emulators.
- Telemetry.
- Changes to the distribution strategy.

## 15. Acceptance Criteria

- [ ] Three Dark Fantasy banner variations presented for review.
- [ ] Gothic or medieval-inspired banner implemented.
- [ ] Decorative border implemented.
- [ ] Norse runes integrated into the visual identity.
- [ ] Existing Hazforge orange identity preserved.
- [ ] Forge-inspired initialization experience implemented.
- [ ] Thematic success messages implemented.
- [ ] Success messages displayed only after successful manifest creation.
- [ ] Visual tokens centralized.
- [ ] Terminal width handled correctly.
- [ ] Unicode and ASCII fallback supported.
- [ ] `NO_COLOR` respected.
- [ ] Non-interactive behavior preserved.
- [ ] Existing CLI functionality preserved.
- [ ] Automated tests passing.
- [ ] Build and packaging functional.
- [ ] Bilingual documentation updated.

## 16. Delivery

Provide a final report in Brazilian Portuguese containing:

- Visual design decisions.
- Three proposed banner variations.
- Selected typography.
- Updated color palette.
- Rune selection.
- Terminal previews.
- Example initialization output.
- Created and modified files.
- Added dependencies, if any.
- Test results.
- Build results.
- Compatibility limitations.
- Final Git status.

Keep all changes within the `feat/anvil-manifest` branch for review.

Do not perform commits, pushes, merges, tags, releases, package publication, or automatic version changes without authorization from the project owner.
