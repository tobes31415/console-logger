import { type LoggerConfig, mergeConfig, resolveConfig } from "./config.js";
import { emitLogEvent, type LogEvent } from "./events.js";
import { formatLog } from "./format.js";
import { isBelowThreshold, LogLevel } from "./log-level.js";

const APP_START_TIME = Date.now();

/**
 * Use this inside your console.log( ) to add formatting as well as forking to any third party loggers you may be using
 *
 * console.log(...logger("This is a test")); // if you omit the level it is assumed to be a debug message
 * console.error(...logger.error("This is an error"));
 */
export interface Logger {
    (message: string, ...extras: any[]): any[];
    debug(message: string, ...extras: any[]): any[];
    error(message: string, ...extras: any[]): any[];
    warn(message: string, ...extras: any[]): any[];
    info(message: string, ...extras: any[]): any[];
    config(newConfig: Partial<LoggerConfig>): void;
}

/**
 * Prints directly to the console instead of returning arguments
 *
 * logger.info("This is a test");
 */
export interface NodeLogger {
    (message: string, ...extras: any[]): void;
    debug(message: string, ...extras: any[]): void;
    error(message: string, ...extras: any[]): void;
    warn(message: string, ...extras: any[]): void;
    info(message: string, ...extras: any[]): void;
    config(newConfig: Partial<LoggerConfig>): void;
}

/**
 * Creates a logger that returns arguments for you to pass to the console,
 * which lets browsers show the line number of your code.
 */
export function createLoggerFor(
    namespace: string,
    config?: Partial<LoggerConfig>,
): Logger {
    return buildLogger(namespace, config, (_level, args) => args);
}

/**
 * Creates a logger that prints directly to the console. Intended for Node, where the
 * console does not show line numbers. In a browser they would point at this library.
 */
export function createNodeLoggerFor(
    namespace: string,
    config?: Partial<LoggerConfig>,
): NodeLogger {
    return buildLogger(namespace, config, (level, args) => {
        // Filtered messages have no arguments, and would print a blank line
        if (args.length > 0) {
            console[level](...args);
        }
    });
}

function buildLogger<T>(
    namespace: string,
    initialConfig: Partial<LoggerConfig> | undefined,
    output: (level: LogLevel, args: any[]) => T,
) {
    let currentConfig = initialConfig;
    const logAt =
        (level?: LogLevel) =>
        (message: string, ...extras: any[]): T => {
            const config = resolveConfig(currentConfig);
            const actualLevel = level ?? config.defaultLogLevel;
            return output(
                actualLevel,
                handleLog(config, namespace, actualLevel, message, extras),
            );
        };
    return Object.assign(logAt(), {
        debug: logAt(LogLevel.debug),
        error: logAt(LogLevel.error),
        info: logAt(LogLevel.info),
        warn: logAt(LogLevel.warn),
        config: (newConfig: Partial<LoggerConfig>) => {
            currentConfig = mergeConfig({}, currentConfig, newConfig);
        },
    });
}

function handleLog(
    config: LoggerConfig,
    namespace: string,
    level: LogLevel,
    message: string,
    extras: any[],
): any[] {
    if (isBelowThreshold(level, config.logThreshold)) {
        return [];
    }
    const time = new Date();
    const logEvent: LogEvent = {
        message,
        namespace,
        level,
        extras,
        time,
        uptime: time.getTime() - APP_START_TIME,
    };
    emitLogEvent(logEvent);
    return formatLog(config, logEvent);
}
