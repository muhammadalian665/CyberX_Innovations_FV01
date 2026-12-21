// Turns the original logo JPGs (brand/) into trimmed, transparent PNGs/WebPs for the web (public/brand/).
// Run with: node scripts/build-brand-assets.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const OUT = "public/brand";
await mkdir(OUT, { recursive: true });

/**
 * Removes a flat background. For a white background, alpha is how far each pixel is from white.
 * The colour is un-premultiplied so anti-aliased edges keep their true hue.
 */
async function knockOut(src, bg /* "white" | "black" */) {
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    let a;
    if (bg === "white") {
      a = 255 - Math.min(r, g, b);
    } else {
      a = Math.max(r, g, b);
    }
    a = a < 12 ? 0 : a; // clean JPEG noise in the background
    const f = a / 255;
    if (bg === "white" && a > 0) {
      out[j] = Math.round(255 - (255 - r) / f);
      out[j + 1] = Math.round(255 - (255 - g) / f);
      out[j + 2] = Math.round(255 - (255 - b) / f);
    } else if (bg === "black" && a > 0) {
      out[j] = Math.min(255, Math.round(r / f));
      out[j + 1] = Math.min(255, Math.round(g / f));
      out[j + 2] = Math.min(255, Math.round(b / f));
    }
    out[j + 3] = a;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).trim();
}

const jobs = [
  ["brand/logo-primary-blue.jpg", "white", "logo-blue"],
  ["brand/logo-mark-blue.jpg", "white", "mark-blue"],
  ["brand/logo-mono-white-on-black.jpg", "black", "logo-white"],
  ["brand/logo-mono-black.jpg", "white", "logo-black"],
];

for (const [src, bg, name] of jobs) {
  const img = await knockOut(src, bg);
  const buf = await img.png().toBuffer();
  const meta = await sharp(buf).metadata();
  await sharp(buf).resize({ width: Math.min(meta.width, 1200) }).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}.png`);
  await sharp(buf).resize({ width: Math.min(meta.width, 1200) }).webp({ quality: 90, alphaQuality: 100 }).toFile(`${OUT}/${name}.webp`);
  const m = await sharp(`${OUT}/${name}.png`).metadata();
  console.log(`${name}: ${m.width}x${m.height}`);
}

// App icons from the mark.
const mark = await (await knockOut("brand/logo-mark-blue.jpg", "white")).png().toBuffer();
const square = (size) =>
  sharp(mark).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png();
await square(512).toFile("src/app/icon.png");
await sharp(mark)
  .resize(140, 140, { fit: "contain", background: { r: 7, g: 8, b: 15, alpha: 1 } })
  .extend({ top: 20, bottom: 20, left: 20, right: 20, background: { r: 7, g: 8, b: 15, alpha: 1 } })
  .png()
  .toFile("src/app/apple-icon.png");
console.log("icons written");
