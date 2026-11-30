# Kalling typography

Four fonts, each with one job. The tokens are in `src/design/tokens.css`. The role classes and the mapping for older screens are in `src/design/typography.css`, which loads last. `e2e/typography.cjs` and `helpers.typeAudit` check the rules on what the browser really renders. The advisor, seller and owner flows run that check at every screenshot step.

The aim is quiet confidence: a modern financial platform with the editorial care of a private investment memorandum. Hierarchy comes from scale, spacing and contrast, not from heavy weights.

### Kalling Celestial (kit v2, November 30)

The Celestial implementation kit sets the hierarchy below and supersedes the larger headline scale from earlier the same day:

- **Clash Grotesk** 500 (wordmark 520), 20 to 64px, tracking -0.02 to -0.03em, line height 1.05 to 1.2. The home hero tops out at 64px.
- **Manrope** 400 for body and 500 to 600 for interface, 11 to 16px. Reading text on the public site is 16px; nothing in the app is below 11px.
- **Instrument Serif** 400, 36 to 72px, for standalone financial figures only: asking and purchase prices, the valuation range, offer prices. A figure inside a sentence or a row stays Manrope.
- **Forum** 400, 24 to 42px, for owner quotes and quiet editorial leads (the confidentiality promise, the closing call, the footer's one line).

Two exceptions are kept and checked: the full-screen phone menu's links are Manrope 22px (Karan approved them for tapping), and form fields stay 16px on phones so they don't zoom.

### Decisions Karan approved on November 30 (before Celestial)

- **Headlines lead on the public site.** The original brief capped the hero at 64px and section headings at 40px. Karan chose the larger scale: the home hero runs to 96px and section headlines to 60px, still at weight 500. On phones 440px wide or less and 740px tall or less, and on the narrowest phones (340px or less) up to 800px tall, the hero steps down to 32px so the whole first screen fits. Working screens (the advisor workspace and the owner portal) keep the quieter 28 to 40px page scale.
- **The wordmark is Clash Grotesk**, not the Forum version in the logo kit.
- **The colours stay as they are.** The logo kit's navy and cream are not used.
- **On phones under 480px wide,** the valuation range is 44px, so both ends fit on one line.
- **The full-screen phone menu** uses Manrope 500 at 22px, because its links fill the screen and must be easy to tap.

## The four fonts

| Font | Job | Where | Weight | Size | Tracking | Line height |
|---|---|---|---|---|---|---|
| Clash Grotesk | Structure and identity | Wordmark | 520 | outlined in the logo | -0.025em | |
| | | Home hero (`--k-type-display`) | 500 | 36 to 64px, by width and height | -0.03em | 1.05 |
| | | Guide and page heroes (`--k-type-display-sub`) | 500 | 36 to 60px | -0.03em | 1.05 |
| | | Public site section headlines (`--k-type-headline`) | 500 | 30 to 48px | -0.02em | 1.08 |
| | | Working screens' page heading (`--k-type-page`) | 500 | 28 to 40px | -0.025em | 1.1 |
| | | Section heading (`--k-type-section`) | 500 | 24 to 32px | -0.02em | 1.15 |
| | | Card, deal and listing titles (`--k-type-card`) | 500 | 20 to 24px | -0.02em | 1.2 |
| Manrope | Everything read and tapped | Body (`--k-type-body`, `--k-type-body-2`) | 400 | 14 to 16px | 0 | 1.5 to 1.55 |
| | | Navigation (`--k-type-nav`) | 500 | 14px | 0 | |
| | | Buttons (`--k-type-button`) | 600 | 15px | 0 | |
| | | Labels and forms (`--k-type-ui-label`) | 500 | 13px (inputs 16px on phones) | 0 | |
| | | Captions, pills (`--k-type-caption`, `--k-type-pill`) | 400, 600 | 12px | 0 | |
| | | Uppercase label above a figure (`--k-type-overline`) | 600 | 11px | +0.08em | |
| Instrument Serif | Financial significance | Hero figure (`--k-type-fig-hero`) | 400 | 56 to 72px (44px on phones under 480px) | -0.02em | 1 |
| | | Listing, deal and offer figure (`--k-type-fig`) | 400 | 40 to 56px | -0.02em | 1 |
| Forum | Humanity and editorial warmth | Editorial heading, trust message, closing (`--k-type-editorial`) | 400 | 28 to 42px | +0.005em | 1.25 |
| | | Owner quote (`--k-type-quote`) | 400 | 24 to 36px | +0.005em | 1.3 |

Every role has a class: `.k-t-display`, `.k-t-page`, `.k-t-section`, `.k-t-card`, `.k-t-body`, `.k-t-body-2`, `.k-t-label`, `.k-t-button`, `.k-t-caption`, `.k-t-pill`, `.k-t-overline`, `.k-t-fig-hero`, `.k-t-fig`, `.k-t-editorial` and `.k-t-quote`. New components use these classes or the tokens. They never name a font directly.

Headings follow their role by default. `h1` is a page heading, `h2` a section or card title, and `h3` a small working subheading in Manrope 600. `h4` to `h6` are Manrope. A screen that needs a bigger role, such as a hero or a listing card, says so with a more specific selector in `typography.css`.

## Rules

- **Clash Grotesk** is used at 500 only (the wordmark at 520), never below 20px or above 64px, and never semibold or bold. It is not used for small interface text.
- **Manrope** is the default font and covers all functional interfaces. Tables and columns of numbers use tabular figures (`.k-t-tabular`, and every `table`).
- **Instrument Serif** is for money and multiples only, from 36 to 72px. That means the asking price, the valuation, enterprise value, cash at closing, transaction value and selected headline metrics. Pair each figure with a small, muted, uppercase Manrope label.
  - Counts are not money. Use Clash Grotesk for them, for example with `<Figure count>`.
  - A figure inside a sentence or a table row is ordinary text, in Manrope.
- **Forum** is for owner quotes, seller stories, trust messages, brand philosophy and closing statements. Attribution and supporting text under it are in Manrope. Forum is never used inside listing or deal cards.
- Never put Instrument Serif and Forum on the same line, and never stack a Clash Grotesk headline directly on a Forum headline.
- Each section has one dominant headline voice. A card uses no more than three fonts.
- There is no synthesised bold or italic (`font-synthesis:none`). Each family shows only the weights it really has.

### Examples

- **Listing card:**
  - the business name is a Clash Grotesk card title;
  - `ASKING PRICE` is a Manrope overline above the price;
  - the price is Instrument Serif at 36 to 48px;
  - revenue, earnings and agreements are in Manrope with tabular figures;
  - the button is in Manrope.
- **Owner portal:**
  - the business name and the stage are in Clash Grotesk;
  - next steps and updates are in Manrope;
  - the valuation range is in Instrument Serif;
  - the number of buyers who fit is in Clash Grotesk, because it is a count.
- **Seller testimonial:** the quote is in Forum and the name and business are in Manrope.

## The logo

The logo is the approved North Star emblem beside "Kalling" set in Clash Grotesk 520 at -0.025em, outlined so it never waits for a font. The emblem's path is the logo kit's, unchanged. Its ring centre sits on the centre of the capital height, and its size and gap follow the kit's own lockup.

- Files: `src/design/brand/kalling-wordmark.svg` (the lockup) and `src/design/brand/kalling-mark.svg` (the emblem).
- `public/favicon.svg` is the emblem in midnight violet, or seashell in dark mode.
- The logo kit also has a Forum version of the wordmark, which is not used.

## Font files and loading

| Font | Source | How it ships |
|---|---|---|
| Manrope | `@fontsource-variable/manrope` | Variable, self-hosted, latin file preloaded |
| Instrument Serif | `@fontsource/instrument-serif` 400 | Self-hosted |
| Forum | `@fontsource/forum` 400 | Self-hosted |
| Clash Grotesk | Fontshare, Medium (500) | Self-hosted, preloaded; not in the repository |

The Fontshare licence allows self-hosting on Kalling's own site but forbids publishing the file, so `ClashGrotesk-Medium.woff2` is never committed. Medium is the only weight headlines use, and the 520 wordmark is outlined in the logo (from the variable file), so the 20 KB Medium file is all a page downloads. Its encoded form also fits GitHub's 48 KB secret limit, which the variable file does not.

- **Locally:** put the unchanged file from the Fontshare download in `src/design/fonts/private/`.
- **On main:** the deploy job writes it from the `CLASH_GROTESK_WOFF2_B64` secret of the github-pages environment.
- **Without the file:** headlines fall back to Manrope and nothing breaks.

Fonts use `font-display: swap`. The Vite build preloads the Clash Grotesk and Manrope latin files, so the first screen does not reflow when they arrive.
