# Kalling typography

Four fonts, each with one job. The tokens are in `src/design/tokens.css`. The role classes and the mapping for older screens are in `src/design/typography.css`, which loads last. `e2e/typography.cjs` and `helpers.typeAudit` check the rules on what the browser really renders. The advisor, seller and owner flows run that check at every screenshot step.

The aim is quiet confidence: a modern financial platform with the editorial care of a private investment memorandum. Hierarchy comes from scale, spacing and contrast, not from heavy weights.

## The four fonts

| Font | Job | Where | Weight | Size | Tracking | Line height |
|---|---|---|---|---|---|---|
| Clash Grotesk | Structure and identity | Wordmark | 520 | outlined in the logo | -0.025em | |
| | | Hero headline (`--k-type-display`) | 500 | 48 to 64px | -0.03em | 1.05 |
| | | Page heading (`--k-type-page`) | 500 | 28 to 40px | -0.025em | 1.1 |
| | | Section heading (`--k-type-section`) | 500 | 24 to 32px | -0.02em | 1.15 |
| | | Card, deal and listing titles (`--k-type-card`) | 500 | 20 to 24px | -0.02em | 1.2 |
| Manrope | Everything read and tapped | Body (`--k-type-body`, `--k-type-body-2`) | 400 | 14 to 16px | 0 | 1.5 to 1.55 |
| | | Navigation (`--k-type-nav`) | 500 | 14px | 0 | |
| | | Buttons (`--k-type-button`) | 600 | 15px | 0 | |
| | | Labels and forms (`--k-type-ui-label`) | 500 | 13px (inputs 16px on phones) | 0 | |
| | | Captions, pills (`--k-type-caption`, `--k-type-pill`) | 400, 600 | 12px | 0 | |
| | | Uppercase label above a figure (`--k-type-overline`) | 600 | 11px | +0.08em | |
| Instrument Serif | Financial significance | Hero figure (`--k-type-fig-hero`) | 400 | 56 to 72px (44px on phones under 480px) | -0.02em | 1 |
| | | Listing and deal figure (`--k-type-fig`) | 400 | 36 to 48px | -0.02em | 1 |
| Forum | Humanity and editorial warmth | Editorial heading, trust message, closing (`--k-type-editorial`) | 400 | 28 to 42px | +0.005em | 1.25 |
| | | Owner quote (`--k-type-quote`) | 400 | 24 to 36px | +0.005em | 1.3 |

Every role has a class: `.k-t-display`, `.k-t-page`, `.k-t-section`, `.k-t-card`, `.k-t-body`, `.k-t-body-2`, `.k-t-label`, `.k-t-button`, `.k-t-caption`, `.k-t-pill`, `.k-t-overline`, `.k-t-fig-hero`, `.k-t-fig`, `.k-t-editorial` and `.k-t-quote`. New components use these classes or the tokens. They never name a font directly.

Headings follow their role by default. `h1` is a page heading, `h2` a section or card title, and `h3` a small working subheading in Manrope 600. `h4` to `h6` are Manrope. A screen that needs a bigger role, such as a hero or a listing card, says so with a more specific selector in `typography.css`.

## Rules

- **Clash Grotesk** is used at 500 only (the wordmark at 520), never below 20px, and never semibold or bold. It is not used for small interface text.
- **Manrope** is the default font and covers all functional interfaces. Tables and columns of numbers use tabular figures (`.k-t-tabular`, and every `table`).
- **Instrument Serif** is for money and multiples only. That means the asking price, the valuation, enterprise value, cash at closing, transaction value and selected headline metrics. Pair each figure with a small, muted, uppercase Manrope label.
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
| Clash Grotesk | Fontshare, variable (200 to 700) | Self-hosted, preloaded; not in the repository |

The Fontshare licence allows self-hosting on Kalling's own site but forbids publishing the file, so `ClashGrotesk-Variable.woff2` is never committed.

- **Locally:** put the unchanged file from the Fontshare download in `src/design/fonts/private/`.
- **On main:** the deploy job writes it from the `CLASH_GROTESK_WOFF2_B64` secret of the github-pages environment.
- **Without the file:** headlines fall back to Manrope and nothing breaks.

Fonts use `font-display: swap`. The Vite build preloads the Clash Grotesk and Manrope latin files, so the first screen does not reflow when they arrive.
