# Build board

The one place to see who is building what. Claude Code and Codex claim a row before starting and
update it when they open a PR. Karan sets the order and approves merges. Shipped work moves to the
"Kalling Master Document" Updates table and leaves this board.

Status: `Next` (not started) · `Building` · `In review` (PR open) · `Blocked` (say why) · `Merged`

| Order | Item | Owner | Branch | Status | PR | Reviewer | Notes |
|---|---|---|---|---|---|---|---|
| 4 | Voice onboarding | Unassigned | | Next | | | Decided: an on-device speech model, so the owner's voice never leaves their device. No rush |
| 5 | Design system | Claude | `claude/design-owner-screens-20261128` | Done | #42 (merged) | Codex | Karan approved the design system artifact (palette, Manrope, Clash Display, Instrument Serif, Forum, wordmark) and Sana as the reference for feel. Owner screens first, for the Monday interviews; the advisor workspace is next |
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
| 50 | Research and recast eval coverage | Codex | `codex/agent-eval-coverage-20261208` | Done | #89 (merged) | | Extend the fictional fixtures and existing scorer from #62 |
| 23 | Valuation pill in the header; one buyer-profile link | Claude | `claude/site-header-pill-20261204` | Done | #63 (merged) | Codex | Karan, Dec 4, after the Hallmark and unslop design audit: kept only these two of the six proposed changes. The pill joins the header row on tablets and phones and stays hidden on desktop, where the header already has Value my company; the buyer-type cards share one Create a buyer profile link |
| 24 | gemma4:12b as the default model for real jobs | Claude | `claude/gemma-default-20261204` | Done | #64 (merged) | Codex | Karan, Dec 4: gemma4:12b scored best on the test sets (#62); qwen3:4b stays as the fallback while gemma4:12b is not installed; real jobs allow 5 minutes a call |
| 25 | Worker reinstall waits for the old worker and confirms the new one runs | Claude | `claude/worker-install-wait-20261205` | Done | #65 (merged) | Codex | Dec 4 Mac reinstall: macOS refused the new worker while the old one was still stopping, and loaded a later install without starting it |
| 26 | Listing signals: SBA fit badge on cards, price check on the listing page | Claude | `claude/listing-badges-20261205` | Done | #66 (merged) | Codex | Karan, Dec 5: ideas from BizBuySell; computed in code from the listing's own figures |
| 28 | Owner marks sale-ready fixes started or done; advisor confirms | Claude | `claude/owner-fix-marks-20261205` | Done | #68 (merged; database update waiting for Karan) | Codex | Karan, Dec 5: from Shopify's setup checklist; database update `20261205090000` for Karan to apply |
| 29 | Listing anonymity holds on every save, not only at publish | Claude | `claude/listing-anonymity-guard-20261205` | Done | #69 (merged; database update `20261205100000` waiting for Karan) | Codex | Security audit, Dec 4 (medium); database update `20261205100000` for Karan to apply |
| 30 | Owner approves the public listing text before it goes live | Claude | `claude/owner-teaser-approval-20261205` | Done | #70 (merged; database update `20261205110000` waiting for Karan) | Codex | Karan, Dec 5: idea 1 of 6, from Iconic's anonymous profile review; database update `20261205110000` |
| 31 | Private listings, shown only to buyers Kalling invites | Claude | `claude/private-listings-20261205` | Done | #71 (merged; database update `20261205120000` waiting for Karan) | Codex | Karan, Dec 5: idea 2 of 6, from Iconic and Nexus Bridge; database update `20261205120000` |
| 32 | Review form: call or email, a time to call, and amounts like "$2.5 million" | Claude | `claude/review-form-contact-20261205` | Done | #72 (merged; database update `20261205130000` waiting for Karan) | Codex | Karan, Dec 5: idea 3 of 6, from Iconic and Baton; database update `20261205130000` |
| 33 | Seller-financing and real-estate filters, with tags on listing cards | Claude | `claude/listing-filters-20261205` | Done | #73 (merged) | Codex | Karan, Dec 5: idea 4 of 6, from BizQuest, LoopNet and DealStream; no database change |
| 34 | Buyer timeline: when a buyer means to buy, shown to advisors and used to rank matches | Claude | `claude/buyer-timeline-20261205` | Done | #74 (merged; database update `20261205140000` waiting for Karan) | Codex | Karan, Dec 5: idea 5 of 6; database update `20261205140000` |
| 35 | Downloadable guide to selling an HVAC company in NJ and NY, sourced | Claude | `claude/sale-guide-20261205` | Done | #75 (merged) | Codex | Karan, Dec 5: idea 6 of 6, from Nexus Bridge and Baton; no database change |
| 36 | Sale guide where owners wait (thank-you message, owner portal) and a print-ready PDF for letters | Claude | `claude/guide-links-20261205` | Done | #76 (merged) | Codex | Karan, Dec 5; stacked on #75; no database change |
| 37 | Resources page: every guide and tool for owners and buyers in one place | Claude | `claude/resources-20261206` | Done | #77 (merged) | Codex | Karan, Dec 6: the blog and guides idea, named Resources; no database change |
| 38 | Resource labels: Guides, Tools, then Insights, News, Articles, Podcasts as they are added | Claude | `claude/resources-labels-20261206` | Done | #78 (merged) | Codex | Karan, Dec 6; no database change |
| 39 | Article pages under Resources; drafts preview locally only until Karan approves | Claude | `claude/article-pages-20261206` | Done | #79 (merged) | Codex | Karan, Dec 6; stacked on #78; no database change |
| 40 | Seller's first ten minutes: three numbers first, only the owner's own answers count, estimate in view on a phone, signed letter folds away | Claude | `claude/first-ten-minutes-20261207` | Done | #80 (merged) | Codex | Karan, Dec 7: items 1, 2, 3 and 6 of the seller friction audit; stacked on #72; no database change |
| 51 | Permission and privacy review of #81, #82 and #83 | Codex | `codex/permission-review-20261208` | Done | #90 (merged) | | Review only; findings on the originating PRs |
| 41 | Advisor workspace locked on kalling.co: sign-in only, no public demo, no footer link | Claude | `claude/advisor-lock-20261208` | Done | #81 (merged) | Codex | Karan, Dec 8: nobody but him sees the advisor workspace for now; no database change |
| 42 | Document requests open when the owner signs the engagement letter, not after the countersignature | Claude | `claude/requests-on-sign-20261208` | Done | #82 (merged; database update `20261208090000` waiting for Karan) | Codex | Karan, Dec 7: item 5 of the seller friction audit; stacked on #80; database update 20261208090000 |
| 43 | New firms by invitation only: close direct firm creation in the database | Claude | `claude/firm-creation-lock-20261208` | Done | #83 (merged) | Codex | Karan, Dec 8: follow-up to #81; database update 20261208100000 |
| 44 | Footer and press and brand kit (after Plasma): Company column, description, logo files, colours, type | Claude | `claude/footer-press-20261208` | Done | #84 (merged) | Codex | Karan, Dec 8; stacked on #81 |
| 45 | Buying power on every listing (after Zillow BuyAbility) | Claude | `claude/buying-power-20261208` | Done | #85 (merged) | Codex | Karan, Dec 8; stacked on #80; touches Market.tsx, also changed by #73 |
| 46 | Track your company's value (after Zillow's Zestimate) | Claude | `claude/value-tracking-20261208` | Done | #86 (merged) | Codex | Karan, Dec 8; stacked on #80 |
| 47 | Your plan for buyers (after Zillow's Plan tab) | Claude | `claude/buyer-plan-20261208` | Done | #87 (merged) | Codex | Karan, Dec 8; touches Market.tsx, also changed by #73 and #85 |
| 48 | Offer round with a deadline: every approved buyer gets the same date, offers close when it passes | Claude | `claude/offer-round-20261208` | Done | #92 (merged) | Codex | Karan, Dec 8: from The Advisory IB's competitive process; database update `20261208110000` |
| 52 | Selling guide: the first buyer who calls, or several at once (plain trade-offs, no figures) | Claude | `claude/competitive-process-20261208` | Done | #93 (merged) | Codex | Karan, Dec 8: from The Advisory IB; touches `Pages.tsx` (also #94) |
| 53 | Owners' questions answered plainly: who we are, who we work with, the 8% fee, how buyers are found, timing as steps (no averages) | Claude | `claude/owner-questions-20261208` | Done | #94 (merged) | Codex | Karan, Dec 8: from The Advisory IB; touches `Pages.tsx` (also #93); renumbered from 49/50, which Codex also used |
| 54 | Publish article 1 (What a buyer looks for) and set the press email | Claude | `claude/publish-article-1-20261209` | Done | #96 (merged) | | Karan, Dec 9: "just publish article 1 to see how it looks we can unpublish later, and do arylamgt@gmail.com for now" |
| 55 | Press page: contact card, no type section, press kit as one ZIP download | Claude | `claude/press-kit-zip-20261210` | Done | #97 (merged) | | Karan, Dec 10 |
| 56 | Sale guide: drop the print-window hint and the "Checked" line (sources stay) | Claude | `claude/guide-trim-20261210` | Done | #98 (merged) | | Karan, Dec 10 |
| 57 | Headlines and wordmark in Overused Grotesk (OFL, committed) instead of Clash Grotesk | Claude | `claude/overused-grotesk-20261210` | Done | #99 (merged) | Codex | Karan, Dec 10; the Clash font secrets are no longer used |
| 58 | Offer privacy fixes from Codex's review of #92 (history without a buyer profile, deadline after a lock wait, id probing) | Claude | `claude/offer-privacy-fixes-20261211` | Done | #101 (merged) | Codex | Karan, Dec 11; database update `20261211090000` |
| 59 | Make the advisor lock browser test reliable | Codex | `codex/advisor-lock-timing-20261211` | Done | #103 (merged) | | Keep the assertion that advisor traffic never reaches a browser-saved project |
| 61 | License check: four questions, then who holds the license after the sale, with the NJ and NY rules cited | Claude | `claude/license-check-20261214` | Done | #105 (merged) | Codex | Karan, Dec 14 ("continue"); from "Free owner tools" in the Master Document. No database update |
| 62 | Owner dashboard for older owners: five plain pages (Home, Your business, Documents, Buyers and offers, Messages), one next step on Home, larger text with a text size button, a bottom menu on phones | Claude | `claude/owner-dashboard-20261215` | Done | #107 (merged) | Codex | Karan, Dec 15; references to come. No database change |
| 63 | Sourcing: more public sources per owner (NJ and NY filings, NYC licenses, websites, reviews), sourced signals, a size band, a one-page owner brief, and letters drawn from the brief | Claude | `claude/sourcing-signals-20261216` | Done | #108 (merged) | Codex | Karan, Dec 16 ("Finding owners" items 1 to 3). Fictional sources only |
| 64 | Sourcing replies and follow-ups: record and sort a reply (stop requests always win), follow-up dates from the owner's words, follow-up letters with their own approval, three unanswered letters at most | Claude | `claude/sourcing-replies-20261216` | Done | #109 (merged) | Codex | Karan, Dec 16 ("Finding owners" item 4). Stacked on #108. Database update `20261216090000_kalling_sourcing_replies` |
| 65 | Local model sorts owner replies the word rules cannot: a new worker job (kalling-worker-4), quote checked word for word, a fictional test set | Claude | `claude/reply-model-20261216` | Done | #110 (merged) | Codex | Karan, Dec 16 ("yes" to the local reply sorter). Stacked on #109 |
| 66 | Sourcing by email: each letter and follow-up can go as an email draft (subject, opt-out, Kalling's postal address), approved like a letter; Kalling never sends | Claude | `claude/sourcing-email-20261216` | Done | #111 (merged) | Codex | Karan, Dec 16 (A). Stacked on #110. Database update `20261216110000_kalling_sourcing_email` |
| 67 | Real public lists in sourcing: New Jersey HVACR licensees, New York Active Corporations and New York City DCWP licenses, read in the browser a line at a time; only decisions are saved; approving and mailing wait for the attorney's clearance | Claude | `claude/public-lists-20261216` | Done | #112 (merged) | Codex | Karan, Dec 16 (B). Stacked on #111 |
| 68 | Owners' real websites in sourcing: an advisor adds a site, the existing page reader captures the home, about and contact pages, and the brief and ranking use what they say, each fact linked to its page | Claude | `claude/owner-websites-20261216` | Done | #113 (merged) | Codex | Karan, Dec 16 (C). Stacked on #112 |
| 69 | Revenue range: $1M to $5M for letters, up to $8M when an owner wants Kalling to run the sale; an "Up to $8M" size filter and a brief note for $5M+ owners | Claude | `claude/revenue-range-20261216` | Done | #114 (merged) | Codex | Karan, Dec 16 ("1M to 5M but flexible ... max 8M"). Stacked on #113 |
| 70 | Document reader: code reads federal tax forms (1120-S, 1065, Schedule C, 941) line by line, the model only sees pages no form reader claims, and the research computer reads scanned PDFs with Docling and Apple's text recognition | Claude | `claude/document-reader-20261216` | Done | #115 (merged) | Codex | Karan, Dec 16 ("approved, build the document reader"). Stacked on #114 |
| 71 | Accounting checks: code checks that figures tie (form lines and statement totals add up, balance sheets balance, tax income matches the P&L apart from known differences, bank deposits roughly match revenue); anything that does not tie goes to a person | Claude | `claude/accounting-checks-20261216` | Done | #116 (merged) | Codex | Karan, Dec 16 ("let's move on to 2"). Stacked on #115 |
| 72 | Update Vite to 8.4.4 and fflate to 0.8.4 (security fixes in the dev server and in ZIP reading) | Claude | `claude/dependency-updates-20261218` | In review | #117 | Codex | Karan, Dec 18: start the follow-ups; npm audit showed one critical (Vite dev server) and one moderate (fflate) |
| 49 | Real paths for the public site | Codex | `codex/public-paths-20261208` | Done | #91 (merged) | | GitHub Pages fallback, public links and browser tests; keep noindex |
| 60 | Serve fixed public pages directly from the build | Codex | `codex/public-page-build-20261211` | Done | #102 (merged) | | Follow-up to #91: return 200 for fixed public pages and keep noindex |

Shipped from this board: Monday polish (#29), Polish sprint: one owner path, flawless on a phone (#36, #39, #40, #41; database updates applied Nov 28), Ask the data room in the demo (#30), Ask the data room hosted (#33, database update applied Nov 26), Seller sourcing agent first cut (#32), Offer builder with financing options (#34), Sourcing decisions saved (#38, database update confirmed Nov 28). Next for sourcing: real license data. See the master document.

## Follow-ups from review (not blocking the Dec 16 stack)

Karan, Dec 18: the stack #107–#116 merges once Codex's GitHub review has no P1 findings; P2 findings go here instead
of holding up the merge. Each is a small PR of its own, after the merge, in this order unless Karan says otherwise.

| Item | From | Notes |
|---|---|---|
| A minus set apart from the dollar sign ("- $12,500") is read as a loss, not a gain | #115 | First: it can reverse a loss. Claude, `claude/minus-dollar-20261218`, In review |
| A fiscal-year return whose dates sit in separate table cells is left for a person, not filed under the calendar year | #115 | |
| Mark an owner's messages read only when they open Messages, not on Home | #107 | Unread advisor messages can lose their badge |
| Keep an owner's unsaved edits on Your business when they switch pages (flush the autosave) | #107 | |
| "Write again after March 2028" waits until April 2028, like "after March" | #109 | |
| The sourcing summary counts approved follow-ups as approved letters | #109 | |
| A failed tax-form check holds that year's recast proposals | #116 | |
| Record another reply while an owner is Replied, keeping earlier replies | #109 | Needs a new migration: the transition tables are in the applied `20261216090000` |
| A follow-up's numeric contact date ("until 1/10/2028") is read, not defaulted to six months | #109 | Until then the advisor sets the date by hand |
| Alias decisions that disagree (draft under the city id, mailed under the filing id) go to a person | #108 | |
| Keep the source record id separate from the decision key, so the brief cites the right license | #108 | |
| A count of someone else's staff ("our supplier has 40 technicians") is not this business's size | #108 | |
| Website pages that disagree on the founding year: the letter makes no founding claim until a person picks | #108 | |
| Reloading a list whose owner or name changed sends an approved letter back for review | #112 | |
| Statement checks restart at each new statement in one PDF (2024 then 2025) | #116 | |
| "Income taxes" is an expense in result checks | #116 | |

## Handoff notes
Short notes one AI leaves for the other: a file both are touching, a decision Karan made, a trap.
Newest first.

- 2026-11-25 (Claude): The seller flow e2e needs the app on port 4173: the local drafting worker
  only accepts that origin. Review copies on other ports fail at "Draft recast".
- 2026-11-25 (Claude): Branches were all `codex/...` until today, including Claude's. From now on
  Claude uses `claude/...`, and CI builds both.
