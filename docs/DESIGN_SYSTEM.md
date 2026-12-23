# Design system

Built on Astryx. Colours, type and component tweaks live in the theme
(`src/themes/cyberx/cyberxTheme.ts`, rebuilt with `npx astryx theme build`),
never in page code.

## Direction

The site works on cool paper with navy ink. The brand colour is the deep
ultramarine at the navy end of the logo, used only for large fields: the
homepage hero, the closing call to action and the footer. It is the theme's
dark mode, so any Astryx component inside `<Band tone="brand">` adapts on its
own.

One bold moment per page. On the homepage it is the three practices set as
verbs (Build, Grow, Reach) in the expanded cut of the typeface. Everything
around it stays quiet: lists and hairline rules instead of card grids.

## Palette

| Name        | Hex       | Use                                         |
| ----------- | --------- | ------------------------------------------- |
| Paper       | `#F5F7FB` | Page background                             |
| White       | `#FFFFFF` | Cards, inputs, tables                       |
| Ink         | `#0E1530` | Text                                        |
| Mist        | `#DCE3F0` | Rules and borders                           |
| Signal      | `#1F4FD8` | Links and primary actions (6.3:1 on white)  |
| Ultramarine | `#0B1A6B` | Brand fields; periwinkle `#A9C4FF` on it     |

## Type

Archivo, one family in two widths. Headings and display text use the
expanded width (`font-stretch: 125%`, set in the theme), echoing the wide
CYBERX wordmark; body text uses the normal width. Sentence case throughout.

## Rules

- No labels above headings, no arrows appended to links, no middle-dot meta
  strings.
- Numbers only where the content is a sequence (the delivery process).
- No invented clients, testimonials, logos or statistics.
- Every page passes axe (WCAG 2 A/AA) in the E2E suite, on desktop and mobile.
