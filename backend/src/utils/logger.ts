type LogLevel = "debug" | "info" | "warn" | "error";
type LogContext = Record<string, unknown>;
const serializeContext = (context?: LogContext) => {
  if (!context) return undefined;

  return Object.fromEntries(
    Object.entries(context).map(([key, value]) => [
      key,
      value instanceof Error
        ? {
            name: value.name,
            message: value.message,
            stack: value.stack,
          }
        : value,
    ])
  );
};
const writeLog = (
  level: LogLevel,
  message: string,
  context?: LogContext
) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(context ? { context: serializeContext(context) } : {}),
  };

  const output = JSON.stringify(entry);

  switch (level) {
    case "debug":
      console.debug(output);
      break;
    case "info":
      console.info(output);
      break;
    case "warn":
      console.warn(output);
      break;
    case "error":
      console.error(output);
      break;
  }
};

export const logger = {
  debug: (message: string, context?: LogContext) =>
    writeLog("debug", message, context),
  info: (message: string, context?: LogContext) =>
    writeLog("info", message, context),
  warn: (message: string, context?: LogContext) =>
    writeLog("warn", message, context),
  error: (message: string, context?: LogContext) =>
    writeLog("error", message, context),
};

export default logger;