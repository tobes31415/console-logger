/**
 * Log level matches the console log levels
 */
export const LogLevel = {
    debug: "debug",
    error: "error",
    info: "info",
    warn: "warn",
} as const;
export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

const LEVEL_SEVERITY: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
};

export function isBelowThreshold(level: LogLevel, threshold: LogLevel) {
    return LEVEL_SEVERITY[level] < LEVEL_SEVERITY[threshold];
}
