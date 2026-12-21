import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * CyberX brand theme: Astryx neutral with the logo's blue as accent,
 * cool neutrals, and tighter corners for an engineered, professional feel.
 */
export const cyberxTheme = defineTheme({
  name: "cyberx",
  extends: neutralTheme,
  color: {
    accent: ["#1c5bd6", "#2196ff"],
    neutralStyle: "cool",
    contrast: "standard",
  },
  typography: {
    body: { family: "var(--font-inter)", fallbacks: "ui-sans-serif, system-ui, sans-serif" },
    heading: { family: "var(--font-space-grotesk)", fallbacks: "ui-sans-serif, system-ui, sans-serif" },
  },
  radius: { base: 4, multiplier: 0.75 },
});
