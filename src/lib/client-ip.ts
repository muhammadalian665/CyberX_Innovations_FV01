/**
 * The visitor's IP address as seen by the reverse proxy in front of the app.
 *
 * Every proxy appends the address it received the request from to
 * X-Forwarded-For, so only the last `trustedHops` entries were written by
 * infrastructure we control. Anything to their left can be forged by the
 * client, which is why the first entry must never be used for rate limiting.
 */
export function clientIp(headers: Headers, trustedHops = 1): string {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (chain.length > 0) return chain[Math.max(0, chain.length - Math.max(1, trustedHops))]!;
  return headers.get("x-real-ip")?.trim() || "unknown";
}
