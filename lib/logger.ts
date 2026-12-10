type LogLevel = "info" | "warn" | "error";

interface LogPayload {
  level: LogLevel;
  timestamp: string;
  event: string;
  message?: string;
  meta?: Record<string, unknown>;
}

function writeLog(level: LogLevel, event: string, message?: string, meta?: Record<string, unknown>) {
  const entry: LogPayload = {
    level,
    timestamp: new Date().toISOString(),
    event,
    ...(message ? { message } : {}),
    ...(meta ? { meta } : {}),
  };
  const serialized = JSON.stringify(entry);
  if (level === "error") {
    console.error(serialized);
  } else if (level === "warn") {
    console.warn(serialized);
  } else {
    console.log(serialized);
  }
}

export const logger = {
  info: (event: string, message?: string, meta?: Record<string, unknown>) =>
    writeLog("info", event, message, meta),
  warn: (event: string, message?: string, meta?: Record<string, unknown>) =>
    writeLog("warn", event, message, meta),
  error: (event: string, message?: string, meta?: Record<string, unknown>) =>
    writeLog("error", event, message, meta),
};
