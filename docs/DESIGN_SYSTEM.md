# Design System

## 1. Brand foundation
The design builds on the primary **blue logo**: an orbit-shaped "C" made of interlocking rings, plus a stencil-cut wordmark. Two ideas carry through the whole site:
- **Orbits / rings:** the three domains (Development, Growth & Sales, Marketing) are drawn as three interlocking orbits. This becomes the hero visual, the section dividers and the loading state.
- **Stencil cuts:** small cut-outs inspired by the wordmark, used in labels and index numbers, to give an engineered, technical feel.

## 2. Colour
| Token | Value | Use |
|---|---|---|
| `ink-950` | `#07080F` | Main dark background (near black, slight blue tint) |
| `ink-900` | `#0D1020` | Raised dark surfaces |
| `ink-700` | `#2A2F45` | Dark borders, dividers |
| `paper-50` | `#F5F4EF` | Off-white background for editorial (light) sections |
| `paper-200` | `#E3E1D8` | Light borders |
| `blue-400` | `#2196FF` | Logo highlight. Links and focus rings on dark |
| `blue-600` | `#1C5BD6` | Primary actions |
| `indigo-700` | `#2A3BF5` | Electric accent (inner logo ring). Used sparingly |
| `navy-900` | `#0A0C6B` | End colour of the logo gradient, deep fills |
| `signal-lime` | `#C8F560` | Single contrast accent for small data highlights in the CRM. Never for large areas |

- **Gradient:** `blue-400 → navy-900`, taken from the logo. It's only used on the logo, the hero orbit and one CTA. It never fills cards.
- **Domain accents** (small markers, not themes): Development `blue-400`, Growth & Sales `signal-lime`, Marketing `#FF6A3D`.
- **Contrast:** all text meets WCAG 2.2 AA (4.5:1 body, 3:1 large text). Text on `blue-600` is always `paper-50`.

## 3. Typography
| Role | Font | Notes |
|---|---|---|
| Display | **Space Grotesk** (variable, self-hosted) | Large, tight-tracked headlines. Its geometric style matches the wordmark |
| Body / UI | **Inter** (variable, self-hosted) | Very readable at CRM data density |
| Mono / labels | **JetBrains Mono** | Index numbers (`01 / DEVELOPMENT`), tech stacks, code |

Fonts are loaded with `next/font`, so they're self-hosted with no external requests and no layout shift.

Type scale (fluid, set with `clamp`): `12 · 14 · 16 · 18 · 22 · 28 · 40 · 56 · 80 · 112` px. Display sizes use −2% tracking, and body text uses a 1.6 line height.

## 4. Space, grid, shape
- **Spacing:** a 4 px base scale (`4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192`).
- **Grid:** 12 columns, max width 1440 px, with 24 px gutters on desktop and 16 px on mobile. Editorial sections break the grid on purpose (offset headlines, full-bleed images).
- **Corner radius:** mostly sharp. `0` for sections, `4px` for inputs and buttons, `8px` maximum for CRM cards. No pill-shaped containers.
- **Borders over shadows:** 1 px hairlines in `ink-700` / `paper-200`. Shadows only for overlays such as menus and dialogs.

## 5. Layout language (public site)
To avoid the "card grid everywhere" look, each section uses a different composition:
1. **Hero:** an oversized split headline with three animated orbits, one per domain, that react to the cursor.
2. **Domains:** three full-width horizontal bands, each with a mono index label, its services listed as plain text and an image on one side.
3. **Capabilities:** an editorial two-column list with sticky headings.
4. **Process:** a numbered horizontal timeline that scrolls on desktop and stacks on mobile.
5. **Work:** large asymmetric case-study tiles.
6. **CTA:** a dark full-bleed band with the gradient orbit.

## 6. Motion
- Used for: page transitions (fade/slide, 300 ms), scroll reveals (opacity + 16 px rise, staggered), orbit animation in the hero, button press feedback, link underline draws.
- Easing: `cubic-bezier(0.2, 0.8, 0.2, 1)`. Durations of 150–400 ms for UI and up to 800 ms for the hero.
- With `prefers-reduced-motion: reduce`, all animation is replaced by a simple fade or nothing.
- Only `transform` and `opacity` are animated. No layout-changing properties.

## 7. CRM (admin) UI
- Dark by default (`ink-950`), with a light-mode toggle.
- Dense but calm: 14 px base text, data in tables, a Kanban board for the lead and deal pipelines.
- Status colours are consistent everywhere (for example NEW=blue, QUALIFIED=lime, WON=green, LOST=muted red), and status is always shown as text too, never colour alone.

## 8. Imagery
- We'll use original abstract visuals (orbits, wireframes, interface mock-ups) where possible, plus freely licensed photos (Unsplash/Pexels). Each photo's source is recorded in `MediaAsset.alt` and a credits file.
- Photos get a subtle duotone treatment (ink + blue) so they look like one consistent set.
- No generic AI illustrations, and no stock photos used just to fill space.
