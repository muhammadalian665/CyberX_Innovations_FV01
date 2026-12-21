import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/config/site";
import { hero } from "@/content/home";

export const alt = `${site.name}: ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The logo never changes, so it is read once when the module loads.
const logo = `data:image/png;base64,${await readFile(join(process.cwd(), "public/brand/logo-white.png"), "base64")}`;

/*
 * The preview shown when a link to the site is shared. It is rendered by
 * Satori, which only understands plain elements with inline styles and fixed
 * colours, so this file is the one place that can't use the design system.
 * The colours are the CyberX theme's page background, text and accent.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#11151d",
        color: "#f3f5f9",
      }}
    >
      {/* Satori needs explicit dimensions: the logo is 1200 x 364. next/image doesn't apply here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} width={264} height={80} alt="" />
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ width: 96, height: 6, background: "#2196ff", borderRadius: 3 }} />
        <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.12, maxWidth: 980 }}>{hero.headline}</div>
        <div style={{ fontSize: 28, color: "#a9b4c7" }}>{site.domain}</div>
      </div>
    </div>,
    size,
  );
}
