type Level = "debug" | "info" | "warn" | "error";

/** Writes structured JSON lines to stdout/stderr, which ends up in Hostinger's app log. */
function write(level: Level, msg: string, meta?: Record<string, unknown>) {
  if (level === "debug" && process.env.NODE_ENV === "production") return;
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg, ...meta });
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (msg: string, meta?: Record<string, unknown>) => write("debug", msg, meta),
  info: (msg: string, meta?: Record<string, unknown>) => write("info", msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => write("warn", msg, meta),
  error: (msg: string, err?: unknown, meta?: Record<string, unknown>) =>
    write("error", msg, {
      ...meta,
      error: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : err,
    }),
};
