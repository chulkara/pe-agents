# Kalling Celestial: the brand in the product

The Kalling Celestial implementation kit (v2, November 30 2026) is the brand reference. This page records how it is
built into the app. The tokens live in `src/design/tokens.css`; the interaction rules in `src/design/theme.css`;
typography in `docs/typography.md`. `e2e/celestial.cjs` checks the colours, the button states and contrast on what the
browser really renders.

## The colours

On Nov 30, after the first Celestial pass, Karan chose Navy (#1A1A70) as the primary dark in place of Petrol, and moved Petrol to a tertiary colour. Navy is on Porcelain at 13.3:1.


| Name | HEX | Where |
|---|---|---|
| Porcelain | #F7F3ED | Every page's canvas |
| Navy | #1A1A70 | Text, the logo, dark panels: the advisor and AI panel, the workspace sidebar, the closing card, toasts, play buttons |
| Petrol | #123C43 | Tertiary: a few graphic panels only (one AI card, the buyer checks card, the selling guide's confidentiality panel) |
| Indigo | #39449D | Every action: buttons, links, selected controls, focus rings |
| Ice Blue | #CEE4EE | Product and AI showcases (the moving sale, the estimate), next-step cards in the owner portal (as a tint) |
| Golden Olive | #898642 | One editorial block: the mission. Text on it is #171A12 (4.7:1) |
| Honey | #E4C998 | Small accents only: the orbits on the mission block, the caption pill on the offers panel |
| Wine | #651C39 | Offers and advisory: the offers panel, the offer note on the opening photo, the confidentiality promise |

Everything else is derived and not a brand colour: muted text #585A7A (6.0:1 on Porcelain), borders #D6D7E1, a quiet
panel #EFEAE2, an Ice Blue tint #E6F1F6, the state shades, the semantic colours and the gradient stops. The older token
names (`--k-deep`, `--k-seashell`, `--k-wheat`, `--k-powder-blue`, `--k-french-blue`, `--k-purple`) are kept as aliases of
their new role so older screens follow without being rewritten. The old plum, sand and periwinkle are retired; the
older screens' grey and lilac values were mapped onto these tokens.

## Buttons and selection

- Every enabled solid button is dark at rest (Indigo #39449D), darker on hover (#323C8A), darker again while pressed
  (#262E70) and returns to rest when released. Small round play and pause buttons are Navy (#1A1A70, #15155E, #0F0F48). The current workspace section is Indigo (#39449D) on the Navy sidebar.
- A selected control (a state picker, a chip, a step tab) stays dark (#292F74), hover included.
- Outline, transparent and background-matched controls are the exception. They keep the surface; hover underlines and
  thickens the border; selection shows as an Indigo bar, border or underline. Selected rows and cards in the workspace
  work this way.
- Disabled is one neutral style (#E3E4EA with #585A7A text). Focus is a 2px ring: Indigo on light surfaces, Ice Blue
  on dark ones. With reduced motion nothing scales when pressed.

## Gradients and graphics

- The Atmosphere gradient sits behind the large product showcases (the moving sale, the estimate, one AI card); Deep
  Water behind large Petrol panels; Twilight, gently, behind the offers panel and the promise. Never behind controls,
  figures in rows or small text, and never as a mask over a photograph.
- Photographs are natural colour. Words over a photograph sit on an opaque card (the closing call, version 2 of the
  first screen), never on a dark fade.
- The supporting graphic is the orbits (`Orbits` in `src/site/Showcase.tsx`): thin crossing paths, small connection
  points and one four-point star, after the North Star emblem. It takes the colour of its panel at low strength and is
  decoration only, never a second logo.

## The logo

The repository's outlined lockup (`src/design/brand/kalling-wordmark.svg`, Clash Grotesk 520, approved with the
typography system) stays the master. The kit's `logos/` folder recolours an earlier lockup set in Clash Grotesk Medium;
its emblem matches but the wordmark outlines differ, so the repository master is kept and coloured Navy (Porcelain on
dark surfaces) through `currentColor`. The favicon is the emblem in Navy.
