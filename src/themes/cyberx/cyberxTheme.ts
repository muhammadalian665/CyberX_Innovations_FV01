import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * CyberX brand theme.
 *
 * Light mode is the working surface: cool paper, navy ink, one signal blue for
 * what you can click. Dark mode is not black: it is the deep ultramarine at the
 * navy end of the logo, used for brand fields (hero, calls to action).
 *
 * Type is one family, Archivo. Headings use its expanded width, echoing the
 * wide letterforms of the CYBERX wordmark; body text stays at normal width.
 *
 * Palette
 *   paper        #F5F7FB  page
 *   white        #FFFFFF  cards, inputs
 *   ink          #0E1530  text
 *   mist         #DCE3F0  rules and borders
 *   signal       #1F4FD8  links and primary actions (6.3:1 on white)
 *   ultramarine  #0B1A6B  brand fields
 */
const PAPER = "#F5F7FB";
const INK = "#0E1530";
const ULTRAMARINE = "#0B1A6B";

export const cyberxTheme = defineTheme({
  name: "cyberx",
  extends: neutralTheme,
  color: {
    accent: ["#1F4FD8", "#A9C4FF"],
    neutralStyle: "cool",
    contrast: "standard",
  },
  tokens: {
    "--color-background-body": [PAPER, ULTRAMARINE],
    "--color-background-surface": ["#FFFFFF", "#13247A"],
    "--color-background-card": ["#FFFFFF", "#13247A"],
    "--color-background-popover": ["#FFFFFF", "#1A2D8A"],
    "--color-background-muted": ["#E9EEF7", "#FFFFFF12"],
    "--color-background-inverted": [INK, PAPER],
    "--color-text-primary": [INK, PAPER],
    "--color-text-secondary": ["#4A5372", "#BCC6EA"],
    "--color-icon-primary": [INK, PAPER],
    "--color-icon-secondary": ["#4A5372", "#BCC6EA"],
    "--color-on-accent": ["#FFFFFF", ULTRAMARINE],
    "--color-border": ["#DCE3F0", "#FFFFFF2E"],
    "--color-border-emphasized": ["#A3AECB", "#8C99D0"],
    "--color-border-control": ["#8E99B8", "#8C99D0"],
    "--color-overlay-hover": ["#0E15300D", "#FFFFFF14"],
    "--color-overlay-pressed": ["#0E15301A", "#FFFFFF24"],
    "--color-skeleton": ["#DCE3F0", "#2A3B96"],
  },
  typography: {
    body: { family: "var(--font-archivo)", fallbacks: "ui-sans-serif, system-ui, sans-serif" },
    heading: { family: "var(--font-archivo)", fallbacks: "ui-sans-serif, system-ui, sans-serif" },
  },
  components: {
    heading: { base: { fontStretch: "125%", letterSpacing: "-0.015em" } },
    text: {
      "type:display-1": { fontStretch: "125%", letterSpacing: "-0.025em" },
      "type:display-2": { fontStretch: "125%", letterSpacing: "-0.02em" },
      "type:display-3": { fontStretch: "125%", letterSpacing: "-0.015em" },
    },
  },
  radius: { base: 4, multiplier: 0.75 },
});
