# Kalling typography

Three fonts, each with one job - Hanken Grotesk for structure and everything read and tapped, Newsreader for
money figures and spoken words, Spline Sans Mono for small caps labels (the aurora system Karan approved on
Dec 29; the design canvas is the source of truth). The earlier four-font system (Overused Grotesk, Manrope,
Instrument Serif, Forum) was retired with the portal reskin PR: nothing loads those families any more, and
the role tokens resolve to the aurora families.

The tokens are in `src/design/tokens.css`. The role classes and the mapping for older screens are in
`src/design/typography.css`, which loads last. `e2e/typography.cjs` and `helpers.typeAudit` check the rules on
what the browser really renders. The advisor, seller and owner flows run that check at every screenshot step.

The aim is quiet confidence: a modern financial platform with the editorial care of a private investment
memorandum. Hierarchy comes from scale, spacing and contrast, not from heavy weights.

## The three fonts

| Font | Job | Where | Weight | Size | Tracking | Line height |
|---|---|---|---|---|---|---|
| Hanken Grotesk | Structure and identity | Wordmark (`--k-type-brand`) | 700 | 21px (outlined in the logo) | -0.02em | 1 |
| | | Home hero (`--k-type-display`) | 500 | 38 to 88px, by width and height | -0.028em | 1.02 |
| | | Guide and page heroes (`--k-type-display-sub`) | 500 | 38 to 76px | -0.028em | 1.03 |
| | | Public site section headlines (`--k-type-headline`) | 500 | 32 to 56px | -0.024em | 1.06 |
| | | Working screens' page heading (`--k-type-page`) | 500 | 28 to 40px | -0.025em | 1.1 |
| | | Section heading (`--k-type-section`) | 500 | 24 to 32px | -0.02em | 1.15 |
| | | Card, deal and listing titles (`--k-type-card`) | 500 | 20 to 24px | -0.02em | 1.2 |
| | Everything read and tapped | Body (`--k-type-body`, `--k-type-body-2`) | 400 | 14 to 16px | 0 | 1.5 to 1.55 |
| | | Navigation (`--k-type-nav`) | 500 | 14px | 0 | |
| | | Buttons (`--k-type-button`) | 600 | 15px | 0 | |
| | | Labels and forms (`--k-type-ui-label`) | 500 | 13px (inputs 16px on phones) | 0 | |
| | | Captions, pills (`--k-type-caption`, `--k-type-pill`) | 400, 600 | 12px | 0 | |
| Newsreader | Financial significance | Hero figure (`--k-type-fig-hero`) | 500 | 52 to 68px (38px on phones under 480px) | -0.02em | 1 |
| | | Listing and deal figure (`--k-type-fig`) | 500 | 34 to 44px | -0.02em | 1 |
| | Humanity and spoken words | Editorial heading, trust message, closing (`--k-type-editorial`) | 400 | 28 to 42px | +0.005em | 1.25 |
| | | Owner quote (`--k-type-quote`) | 400 | 24 to 36px | +0.005em | 1.3 |
| Spline Sans Mono | Small caps labels | Uppercase overline above a figure or section (`--k-type-overline`) | 500 | 11px | +0.12em | 1.4 |

Every role has a class: `.k-t-display`, `.k-t-page`, `.k-t-section`, `.k-t-card`, `.k-t-body`, `.k-t-body-2`, `.k-t-label`, `.k-t-button`, `.k-t-caption`, `.k-t-pill`, `.k-t-overline`, `.k-t-fig-hero`, `.k-t-fig`, `.k-t-editorial` and `.k-t-quote`. New components use these classes or the tokens. They never name a font directly.

Headings follow their role by default. `h1` is a page heading, `h2` a section or card title, and `h3` a small working subheading in Hanken Grotesk 600. `h4` to `h6` are Hanken Grotesk. A screen that needs a bigger role, such as a hero or a listing card, says so with a more specific selector in `typography.css`.

## Rules

- **Hanken Grotesk** is the default font: headlines at Medium (500), body and interfaces at 400 to 700. Tables and columns of numbers use tabular figures (`.k-t-tabular`, and every `table`).
- **Newsreader** carries money, multiples and spoken words, never interface text. That means the asking price, the valuation, enterprise value, cash at closing, transaction value, selected headline metrics, owner quotes and trust messages. It never goes above 72px. Pair each headline figure with a small label: the Spline Sans Mono overline on the advisor's screens and the public site, or a plain Hanken Grotesk label in the owner's portal, where nothing may be under 15px.
  - Counts are not money, but under aurora the figure face carries them too, as on the approved canvas (`Buyers fit - 9`); large counts use the `--k-type-fig` scale through `.k-count` and `.k-fig-count`.
  - A figure inside a sentence or a table row is ordinary text, in Hanken Grotesk.
- **Spline Sans Mono** is only for small uppercase labels, 11 to 14px, with wide tracking. Never inside the owner's portal pages (their floor is 15px) and never for reading text.
- Each section has one dominant headline voice. A card uses no more than three fonts.
- There is no synthesised bold or italic (`font-synthesis:none`). Each family shows only the weights it really has.

### Examples

- **Listing card:**
  - the business name is a Hanken Grotesk card title;
  - `ASKING PRICE` is a Spline Sans Mono overline above the price;
  - the price is Newsreader at 34 to 44px;
  - revenue, earnings and agreements are in Hanken Grotesk with tabular figures;
  - the button is in Hanken Grotesk.
- **Owner portal:**
  - the business name and the stage are in Hanken Grotesk;
  - next steps and updates are in Hanken Grotesk;
  - the valuation range is in Newsreader;
  - labels above figures are Hanken Grotesk at 15px or more, never the mono.
- **Advisor metric card:** a Spline Sans Mono overline, a big Newsreader figure, a one-line Hanken Grotesk caption.
- **Seller testimonial:** the quote is in Newsreader and the name and business are in Hanken Grotesk.

## The logo

The logo is the approved North Star emblem beside the "Kalling" wordmark, outlined in the SVG so it never waits for a font. The emblem's path is the logo kit's, unchanged. Its ring centre sits on the centre of the capital height, and its size and gap follow the kit's own lockup.

- Files: `src/design/brand/kalling-wordmark.svg` (the lockup) and `src/design/brand/kalling-mark.svg` (the emblem).
- `public/favicon.svg` is the emblem in Twilight Navy, or Morning Ivory in dark mode.

## Font files and loading

| Font | Source | How it ships |
|---|---|---|
| Hanken Grotesk | `@fontsource/hanken-grotesk` 400, 500, 600, 700 | Self-hosted, latin 400 and 500 preloaded |
| Newsreader | `@fontsource/newsreader` 400, 500, 400 italic | Self-hosted, latin 400 preloaded |
| Spline Sans Mono | `@fontsource/spline-sans-mono` 500 | Self-hosted |

Licences are in `public/fonts/LICENSES.txt` (all three are SIL OFL 1.1). Fonts use `font-display: swap`. The Vite build preloads the Hanken Grotesk and Newsreader latin files, so the first screen does not reflow when they arrive. The retired families' packages (`@fontsource-variable/manrope`, `@fontsource/instrument-serif`, `@fontsource/forum`) are uninstalled, and the committed `OverusedGrotesk-latin.woff2` and its `FontFace` loader are gone.
