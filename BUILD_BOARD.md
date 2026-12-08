# Build board

The one place to see who is building what. Claude Code and Codex claim a row before starting and
update it when they open a PR. Karan sets the order and approves merges. Shipped work moves to the
"Kalling Master Document" Updates table and leaves this board.

Status: `Next` (not started) · `Building` · `In review` (PR open) · `Blocked` (say why) · `Merged`

| Order | Item | Owner | Branch | Status | PR | Reviewer | Notes |
|---|---|---|---|---|---|---|---|
| 4 | Voice onboarding | Unassigned | | Next | | | Decided: an on-device speech model, so the owner's voice never leaves their device. No rush |
| 5 | Design system | Claude | `claude/design-owner-screens-20261128` | In review | #42 (foundation, merged), #43 (home page, merged), #44 (sell, buy, value and listings pages, merged), #45 (owner screens, merged), #46 (advisor workspace, merged) | Codex | Karan approved the design system artifact (palette, Manrope, Clash Display, Instrument Serif, Forum, wordmark) and Sana as the reference for feel. Owner screens first, for the Monday interviews; the advisor workspace is next |
| 7 | kalling.co domain | Claude | `claude/kalling-domain-20261128` | Done | #47 (merged) | Codex | Karan bought kalling.co (Namecheap). Links, the local worker and the file validator accept the new domain; DNS, GitHub Pages and Supabase steps are Karan's |
| 8 | Home page, world class: photographs and stages | Claude | `claude/home-world-class-20261129` | Done | #48 (merged) | Codex | Karan: the home page still looked like any AI page. Rebuilt after Sana with his photos, graded into the palette |
| 9 | New logo: round mark and wordmark | Claude | `claude/logo-mark-20261129` | Done | #49 (merged) | Codex | Karan's new logo, traced to one SVG; the mark alone is the favicon |
| 10 | Selling and buying guides in the home page's language | Claude | `claude/site-pages-round2-20261129` | Done | #50 (merged) | Codex | The portal stage, sticky headings, step cards, fact tiles and the closing call on Sell and Buy |
| 11 | Typography: four-font system, Clash Grotesk, North Star logo | Claude | `claude/typography-20261129` | Done | #51 (merged) | Codex | Karan's brief: Clash Grotesk for structure, Manrope for reading, Instrument Serif for money, Forum for human words; the approved North Star emblem with a Clash Grotesk wordmark |
| 12 | Photographs in the selling and buying guides | Claude | `claude/page-photos-20261130` | Done | #52 (merged) | Codex | Karan's photos, graded: street (confidentiality), horizon and office (closing calls) |
| 13 | Landing refinements and seller sign-in | Claude | `claude/landing-refine-20261130` | Done | #53 (merged) | Codex | Karan approved the previews Nov 30: warm greys, an icon on each fact, no rule under the header, a Sign in menu for owners and buyers |
| 14 | Home page that shows the product | Claude | `claude/home-showcase-20261130` | Done | #54 (merged) | Codex | A moving sample sale, the mission, two ways to sell on a dark band and a rooftop photo with sample notes, after Mollie, Revolut, Sana, Robinhood and Shopify. Previews sent to Karan Nov 30, not pushed until he approves |
| 15 | Kalling's look: the earlier design with Celestial touches | Claude | `claude/celestial-brand-20261130` | Done | #55 (merged) | Codex | Karan, Nov 30: earlier design on Porcelain; Navy dark panels; Indigo actions with the Celestial button states; Wine offers and promise with blue buttons; Golden Olive mission block with North Star orbits; light golden olive in place of sand; his recoloured rooftop photo. Stacked on row 14. Not pushed until he approves |
| 16 | Home opening photo in four stages | Claude | `claude/hero-scenes-20261130` | Done | #56 (merged) | Codex | Karan, Nov 30 (teardown of Mollie and Revolut): a row of four stage pictures under the rooftop (Value, Prepare, Meet buyers, Close) swaps the photo and its notes; every figure names its source. Next: the photo shrinks into three sample owner cards on scroll. Not pushed until he approves |
| 17 | Home opening photo shrinks into three sample cards | Claude | `claude/hero-cards-20261130` | Done | #57 (merged) | Codex | Karan, Nov 30: after Revolut, the opening photo shrinks into the middle of three sample companies' cards as the page scrolls (wide screens with motion); phones and reduced motion get the photo, then the cards in a row. Stacked on #56 |
| 18 | Home estimate card stays still while sliding | Claude | `claude/value-card-steady-20261201` | Done | #58 (merged) | Codex | Karan, Dec 1 (screen recording): the estimate jumped between one line and two as the sliders moved, so the card changed height under the cursor. The figure now always sits on two lines |
| 19 | Buying guide: a company and its numbers first | Claude | `claude/buy-page-20261201` | Done | #59 (merged) | Codex | Karan, Dec 1 (teardown of Mollie Capital, Shopify Capital, Robinhood): split hero with a live listing on the condensers photo, For sale now, the five steps in one row, What it takes to buy one (lib/buyMath.ts over lib/sba.ts, 10.5% example rate), and With Kalling or on your own |
| 20 | New photos and the paperwork animation | Claude | `claude/buy-photos-paperwork-20261201` | Done | #60 (merged) | Codex | Karan, Dec 1: the café meeting photo with the three checks on it for Your request, then the name; the van in a driveway behind the home page promise; and The paperwork, in order: scrolling feeds stacks of papers into the Kalling machine and a signed closing summary comes out |
| 21 | Buying guide rebuilt on Mollie's Payments layout | Claude | `claude/buy-mollie-20261201` | Done | #61 (merged) | Codex | Karan, Dec 1: the product's own screens beside the promise, the five steps as tabs with a screen each, four what-you-get cards, the calculator on a deep stage, With Kalling or on your own as two cards, who buys, and proof and stories built but hidden until real ones exist |
| 22 | Agent test sets: research and recast | Claude | `claude/agent-test-sets-20261201` | Done | #62 (merged) | Codex | Growth plan, due Dec 12: 12 research cases (44 claims) and 12 recast cases (86 figures) with traps, scored in code through the real local-only playbooks; `npm run eval:agents` on the research computer, an oracle check proves the harness |
| 23 | Valuation pill in the header; one buyer-profile link | Claude | `claude/site-header-pill-20261204` | Done | #63 (merged) | Codex | Karan, Dec 4, after the Hallmark and unslop design audit: kept only these two of the six proposed changes. The pill joins the header row on tablets and phones and stays hidden on desktop, where the header already has Value my company; the buyer-type cards share one Create a buyer profile link |
| 24 | gemma4:12b as the default model for real jobs | Claude | `claude/gemma-default-20261204` | Done | #64 (merged) | Codex | Karan, Dec 4: gemma4:12b scored best on the test sets (#62); qwen3:4b stays as the fallback while gemma4:12b is not installed; real jobs allow 5 minutes a call |
| 25 | Worker reinstall waits for the old worker and confirms the new one runs | Claude | `claude/worker-install-wait-20261205` | Done | #65 (merged) | Codex | Dec 4 Mac reinstall: macOS refused the new worker while the old one was still stopping, and loaded a later install without starting it |
| 26 | Listing signals: SBA fit badge on cards, price check on the listing page | Claude | `claude/listing-badges-20261205` | Done | #66 (merged) | Codex | Karan, Dec 5: ideas from BizBuySell; computed in code from the listing's own figures |
| 28 | Owner marks sale-ready fixes started or done; advisor confirms | Claude | `claude/owner-fix-marks-20261205` | Done | #68 (merged; database update waiting for Karan) | Codex | Karan, Dec 5: from Shopify's setup checklist; database update `20261205090000` for Karan to apply |
| 35 | Downloadable guide to selling an HVAC company in NJ and NY, sourced | Claude | `claude/sale-guide-20261205` | In review | #75 | Codex | Karan, Dec 5: idea 6 of 6, from Nexus Bridge and Baton; no database change |
| 36 | Sale guide where owners wait (thank-you message, owner portal) and a print-ready PDF for letters | Claude | `claude/guide-links-20261205` | In review | #76 | Codex | Karan, Dec 5; stacked on #75; no database change |
| 37 | Resources page: every guide and tool for owners and buyers in one place | Claude | `claude/resources-20261206` | In review | #77 | Codex | Karan, Dec 6: the blog and guides idea, named Resources; no database change |
| 47 | Your plan for buyers (after Zillow's Plan tab) | Claude | `claude/buyer-plan-20261208` | In review | PR_NUM | Codex | Karan, Dec 8; touches Market.tsx, also changed by #73 and #85 |

Shipped from this board: Monday polish (#29), Polish sprint: one owner path, flawless on a phone (#36, #39, #40, #41; database updates applied Nov 28), Ask the data room in the demo (#30), Ask the data room hosted (#33, database update applied Nov 26), Seller sourcing agent first cut (#32), Offer builder with financing options (#34), Sourcing decisions saved (#38, database update confirmed Nov 28). Next for sourcing: real license data. See the master document.

## Handoff notes
Short notes one AI leaves for the other: a file both are touching, a decision Karan made, a trap.
Newest first.

- 2026-11-25 (Claude): The seller flow e2e needs the app on port 4173: the local drafting worker
  only accepts that origin. Review copies on other ports fail at "Draft recast".
- 2026-11-25 (Claude): Branches were all `codex/...` until today, including Claude's. From now on
  Claude uses `claude/...`, and CI builds both.
