# Divider catalogue: first implementation plan after Gallery

**Scope:** DEV-DIV-01–05 and 08 first. No implementation until the exact Gallery draft is merged. The existing Elements → Dividers group stays the only home; Separator and Wave remain quick actions. Reuse the Section library's single transient, non-saving preview and existing modal/focus patterns. Reuse the neutral Separator, Spacer and existing local Icon/Image assets before adding a node. Use a discriminator on new optional separator properties; keep old empty, dotted, dashed and wave nodes byte-compatible.

| Family | Planned distinct specimens | Shared behavior |
| --- | ---: | --- |
| Lines | 12 | Solid, dashed, dotted, double, groove and fade; separate alternate recipes use a materially different width/weight/alignment, not a copy with a new name. |
| Icons | 10 | Ten restrained glyph-and-rule arrangements using verified built-in icons, with a neutral token palette and single editable center content. |
| Text | 10 | Editable short labels and typographic ornaments. Localize display names and intentional sample words, preserving explicit author copy. |
| Shapes | 12 | Wave, slant, arc, steps, zigzag, cloud and torn-edge silhouettes with genuinely different directions or geometry where an alternate is included. No authored SVG injection. |
| Space | 8 | Distinct token-based spacing profiles, including different responsive sizing. Real empty output, visible hatching only in editing. |
| Decorative | 8 | Compound lines and small ornaments with distinct structure. No fake decorative padding, flash or mandatory motion. |

**Test first.** Re-run the saved missing-command Chromium RED on exact verified Gallery main. Add model probes for all intended enum values and invalid enumerations, at least 60 unique normalized render descriptors (exclude title/token palette from the uniqueness fingerprint), neutral signed property data bounded to the correct type, legacy round-trip, and authored dimensions surviving a supported replacement. Next prove compact keyboard selection, cancel with no project revision change, insert exactly once, one undo, reopen, line semantics, end-aligned or centered icon/text/media, shape direction/adjacent palette, and phone spacing. New position changes use the existing selection identity guard, never replace arbitrary siblings. Test two different palettes to catch fixed colors and French labels, and no-network offline rendering.

**Target gate.** Add one canonical divider gallery export capability and show it only when configured; independently test material output or exact adapter-owned fallback for each registration. Static uses native separator semantics and no script. Preserve available native WordPress/Woo blocks and explicit unsupported shape/crop behavior rather than altering their core. Drupal reports content omission. Make no alpha claim while phase or installer proof is open.
