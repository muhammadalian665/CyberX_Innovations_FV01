/**
 * Turns the mysql:// URL into driver pool settings. Shared hosting limits
 * MySQL connections per user, so the pool is kept deliberately small.
 * Kept free of server-only imports so scripts (the seed) can use it too.
 */
export function poolConfigFromUrl(url: string, connectionLimit = 5) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
    connectionLimit,
    acquireTimeout: 10_000,
  };
}
