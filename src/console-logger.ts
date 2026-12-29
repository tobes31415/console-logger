import { type Observable, Subject } from "@tobes31415/basic-observables";
import { deepAssign, isNullorUndefined, nullishCoalesce } from "./util.js";

const APP_START_TIME = Date.now();

/**
 * Log level matches the console log levels
 */
export enum LogLevel {
    debug = "debug",
    error = "error",
    info = "info",
    warn = "warn",
}

function LevelToNumber(level: LogLevel): number {
    switch (level) {
        case LogLevel.debug:
            return 0;
        case LogLevel.info:
            return 1;
        case LogLevel.warn:
            return 2;
        case LogLevel.error:
            return 3;
    }
}

/**
 * The information broadcast to the observable when the logger is invoked
 */
export interface LogEvent {
    message: string;
    extras: any[];
    namespace: string;
    time: Date;
    uptime: number;
    level: LogLevel;
}

/**
 * The sections of the log event controlled by the formatter
 */
export type LogEventFormatSections = keyof Omit<LogEvent, "extras">;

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
 * Controls which messages are logged and how they are formatted
 */
export interface LoggerConfig {
    defaultLogLevel: LogLevel;
    logThreshold: LogLevel;
    /** Sections to print, in order. Any other string is printed as is. */
    include: (LogEventFormatSections | (string & {}))[];
    style?: Partial<Record<LogEventFormatSections, string>>;
    format?: Partial<
        Record<LogEventFormatSections, string | ((value: any) => string)>
    >;
    delimiter: string;
}

const DEFAULT_STYLE = {
    namespace: "color: dimgray",
    level: "color: dimgray",
    uptime: "color: darkgray",
    time: "color: lightgray",
};
const DEFAULT_FORMAT = {
    namespace: "[${namespace}]",
    uptime: (uptime: number) => `${uptime / 1000}s`,
    time: (time: Date) => time.toISOString(),
    level: (level: LogLevel) => level.toUpperCase(),
    message: "${message}",
};
const DEFAULT_CONFIG: LoggerConfig = {
    defaultLogLevel: LogLevel.debug,
    logThreshold: LogLevel.debug,
    include: ["namespace", "uptime", "-", "message"],
    style: Object.assign({}, DEFAULT_STYLE),
    format: Object.assign({}, DEFAULT_FORMAT),
    delimiter: " ",
};
const currentGlobalConfig = deepAssign({}, DEFAULT_CONFIG);

const broadcastEvent = new Subject<LogEvent>();
export const onLogEvent: Observable<LogEvent> = broadcastEvent;

export function customizeDefaultLogConfig(newConfig: Partial<LoggerConfig>) {
    deepAssign(
        currentGlobalConfig,
        DEFAULT_CONFIG,
        currentGlobalConfig,
        newConfig,
    );
}

export function createLoggerFor(
    namespace: string,
    config?: Partial<LoggerConfig>,
): Logger {
    let currentConfig = config;
    const getConfig = (): LoggerConfig =>
        deepAssign({}, currentGlobalConfig, currentConfig);
    const result: Logger = handleLog.bind(
        undefined,
        getConfig,
        namespace,
        undefined,
    ) as Logger;
    Object.values(LogLevel).forEach(
        (level) =>
            (result[level] = handleLog.bind(
                undefined,
                getConfig,
                namespace,
                level,
            )),
    );
    result.config = (newConfig) => {
        const previousConfig = currentConfig;
        currentConfig = deepAssign({}, previousConfig, newConfig);
    };
    return result;
}

function handleLog(
    configFn: () => LoggerConfig,
    namespace: string,
    level: LogLevel | undefined,
    message: string,
    ...extras: any[]
): any[] {
    const config = configFn();
    const actualLevel = level || config.defaultLogLevel;
    if (LevelToNumber(actualLevel) < LevelToNumber(config.logThreshold)) {
        return [];
    }
    const time = new Date();
    const logEvent: LogEvent = {
        message,
        namespace,
        level: actualLevel,
        extras,
        time,
        uptime: time.getTime() - APP_START_TIME,
    };
    try {
        broadcastEvent.next(logEvent);
    } catch {}
    return formatLog(config, logEvent);
}

function formatLog(config: LoggerConfig, event: LogEvent): any[] {
    const result: string[] = [];
    const styles: string[] = [];
    let isStyleApplied = false;
    config.include.forEach((include) => {
        const section = include as LogEventFormatSections;
        const value = event[section];
        const interim: string[] = [];
        const clearStyle = () => {
            if (isStyleApplied) {
                interim.push("%c");
                styles.push("");
                isStyleApplied = false;
            }
        };

        if (isNullorUndefined(value)) {
            clearStyle();
            interim.push(section); // a literal
        } else {
            if (config.style && config.style[section]) {
                interim.push("%c");
                styles.push(config.style[section]);
                isStyleApplied = true;
            } else {
                clearStyle();
            }
            const formatter = config.format
                ? config.format[section]
                : undefined;
            if (!formatter) {
                interim.push("" + value);
            } else if (typeof formatter === "string") {
                interim.push(
                    formatter.replace("${" + section + "}", "" + value),
                );
            } else if (typeof formatter === "function") {
                interim.push(formatter(value));
            } else {
                console.error(formatter, config);
                throw new Error(
                    "Log Formatter invalid, must be string or function",
                );
            }
        }
        result.push(interim.join(""));
    });
    return [
        result.join(nullishCoalesce(config.delimiter, " ")),
        ...styles,
        ...event.extras,
    ];
}
