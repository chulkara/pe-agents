# Kalling's look

Karan's direction on November 30, after comparing the earlier design with a full pass of the Kalling Celestial kit
(v2): keep the earlier design, and bring across five things from Celestial. The tokens are in `src/design/tokens.css`,
the interaction rules at the end of `src/design/theme.css`, and typography in `docs/typography.md` (the lighter,
larger Overused Grotesk headlines of the earlier design). `e2e/celestial.cjs` checks the colours, the button states and
contrast on what the browser really renders.

## Colours

| Name | HEX | Where |
|---|---|---|
| Porcelain | #F7F3ED | Every page's canvas (was the peach seashell) |
| Dark blue | #3E4B8D | The Value my company blue (Karan, Nov 30), for dark panels: the advisor and AI panel, the "two ways to sell" band, the workspace sidebar, toasts, play buttons, the browser tab icon (was midnight violet) |
| Indigo | #39449D | Every action: buttons, links, selected controls, focus rings, including on Wine |
| Wine | #651C39 | Offers and advisory: the "selling with Kalling" panel and the confidentiality promise, each with Indigo buttons |
| Golden Olive | #898642 | The mission block (Porcelain headline, 3.4:1, AA for large text) with the North Star orbits in Porcelain; and where the sand used to be: the estimate panel, the warm AI cards, the owner's next step, the offers caption (black or #171A12 text, 4.7:1 and up) |
| Powder blue | #a6bcc9 | The earlier design's product stage (the moving sale), unchanged |

Text stays black, as in the earlier design.

## Buttons and selection (from Celestial)

- Every enabled solid button is dark at rest (Indigo #39449D), darker on hover (#323C8A), darker again while pressed
  (#262E70) and returns to rest when released. Play and pause buttons are the dark blue (#3E4B8D, #353F78, #2A3260).
- A selected control (a state picker, a chip, a step tab) stays dark (#292F74), hover included. The current workspace
  section is a darker blue (#2E386C) on the sidebar.
- Outline, transparent and background-matched controls keep the surface; hover underlines; selected rows and cards show
  an Indigo bar and border.
- Disabled is one neutral style (#E3E4EA with #585A7A text). Focus is a 2px ring, Indigo on light surfaces and a light
  ring on dark ones. With reduced motion nothing scales when pressed.

## Graphic and photographs

- The orbits (`Orbits` in `src/site/Showcase.tsx`) sit on the mission block only: thin crossing paths, small connection
  points and one four-point star, after the North Star emblem, drawn in Porcelain. Decoration, never a
  second logo.
- The home photograph is Karan's recolour of the Unsplash rooftop; the other photographs are in natural colour.
- On phones the floating valuation pill is a compact "Free valuation" button at the bottom right, clear of the safe area,
  and it hides while someone is typing.

## The logo

The repository's outlined lockup (`src/design/brand/kalling-wordmark.svg`) stays the master, coloured by the text around
it. The Celestial kit's `logos/` recolour an earlier lockup whose wordmark outlines differ, so they are not used.
