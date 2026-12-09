import "server-only";

type LogLevel = "info" | "warn" | "error";

type LogContext = Readonly<Record<string, string | number | boolean | null | undefined>>;

/**
 * Minimal structured logger. Callers pass only redacted context: never tokens,
 * source text, provider payloads or raw error messages from SDKs.
 */
function writeLogEntry(logLevel: LogLevel, logMessage: string, logContext: LogContext): void {
  if (process.env.NODE_ENV === "test" && logLevel !== "error") {
    return;
  }
  const serializedEntry = JSON.stringify({
    level: logLevel,
    message: logMessage,
    time: new Date().toISOString(),
    ...logContext,
  });
  if (logLevel === "error") {
    console.error(serializedEntry);
  } else if (logLevel === "warn") {
    console.warn(serializedEntry);
  } else {
    console.info(serializedEntry);
  }
}

export const logger = {
  info: (logMessage: string, logContext: LogContext = {}): void => {
    writeLogEntry("info", logMessage, logContext);
  },
  warn: (logMessage: string, logContext: LogContext = {}): void => {
    writeLogEntry("warn", logMessage, logContext);
  },
  error: (logMessage: string, logContext: LogContext = {}): void => {
    writeLogEntry("error", logMessage, logContext);
  },
};
