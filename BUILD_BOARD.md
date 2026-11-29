# Build board

The one place to see who is building what. Claude Code and Codex claim a row before starting and
update it when they open a PR. Karan sets the order and approves merges. Shipped work moves to the
"Kalling Master Document" Updates table and leaves this board.

Status: `Next` (not started) · `Building` · `In review` (PR open) · `Blocked` (say why) · `Merged`

| Order | Item | Owner | Branch | Status | PR | Reviewer | Notes |
|---|---|---|---|---|---|---|---|
| 3 | Polish sprint: one owner path, flawless on a phone | Claude | `claude/polish-owner-path-20261126` | In review | #36 (part 1, merged), #39 (part 2, merged), #40 (part 3), #41 (part 4, merged) | Codex | Free valuation to closed sale; every screen and word reviewed. No new features until done |
| 4 | Voice onboarding | Unassigned | | Next | | | Decided: an on-device speech model, so the owner's voice never leaves their device. No rush |
| 5 | Design system | Claude | `claude/design-system-20261128` | In review | #42 (foundation, merged), #43 (home page, merged), #44 (sell, buy, value and listings pages, merged) | Codex | Karan approved the design system artifact (palette, Manrope, Clash Display, Instrument Serif, Forum, wordmark) and Sana as the reference for feel. #42 is the foundation across every screen; per-screen passes follow |
| 7 | kalling.co domain | Claude | `claude/kalling-domain-20261128` | In review | #PR | Codex | Karan bought kalling.co (Namecheap). Links, the local worker and the file validator accept the new domain; DNS, GitHub Pages and Supabase steps are Karan's |

Shipped from this board: Monday polish (#29), Ask the data room in the demo (#30), Ask the data room hosted (#33, database update applied Nov 26), Seller sourcing agent first cut (#32), Offer builder with financing options (#34), Sourcing decisions saved (#38, database update confirmed Nov 28). Next for sourcing: real license data. See the master document.

## Handoff notes
Short notes one AI leaves for the other: a file both are touching, a decision Karan made, a trap.
Newest first.

- 2026-11-25 (Claude): The seller flow e2e needs the app on port 4173: the local drafting worker
  only accepts that origin. Review copies on other ports fail at "Draft recast".
- 2026-11-25 (Claude): Branches were all `codex/...` until today, including Claude's. From now on
  Claude uses `claude/...`, and CI builds both.
