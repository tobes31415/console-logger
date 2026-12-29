import {
    type EventHandler,
    type Observable,
    type Observer,
    Subject,
    type Subscription,
} from "@tobes31415/basic-observables";
import { deepAssign, nullishCoalesce } from "./util.js";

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

class LogEventSubject extends Subject<LogEvent> {
    override subscribe(
        nextOrObserver: EventHandler<LogEvent> | Partial<Observer<LogEvent>>,
        error?: EventHandler<any>,
        complete?: EventHandler<void>,
    ): Subscription {
        let observer: Partial<Observer<LogEvent>> =
            typeof nextOrObserver === "function"
                ? { next: nextOrObserver, error, complete }
                : nextOrObserver;
        const subscription = super.subscribe({
            next: (event) => {
                // Subject drops a subscriber that throws. A failing log reporter should
                // not stop receiving logs, so report its error and carry on.
                try {
                    observer.next?.(event);
                } catch (reason) {
                    console.error("Error in onLogEvent subscriber", reason);
                }
            },
            error: (reason) => observer.error?.(reason),
            complete: () => observer.complete?.(),
        });
        return {
            unsubscribe: () => {
                // As of basic-observables 2.0.1, unsubscribing from a Subject has no
                // effect, so also let go of the observer to stop calling it.
                observer = {};
                subscription.unsubscribe();
            },
        };
    }
}

const broadcastEvent = new LogEventSubject();
/**
 * Emits every message that passes its logger's threshold
 */
export const onLogEvent: Observable<LogEvent> = broadcastEvent;

export function customizeDefaultLogConfig(newConfig: Partial<LoggerConfig>) {
    deepAssign(currentGlobalConfig, newConfig);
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
    broadcastEvent.next(logEvent);
    return formatLog(config, logEvent);
}

const FORMAT_SECTIONS: readonly string[] = [
    "message",
    "namespace",
    "time",
    "uptime",
    "level",
] satisfies LogEventFormatSections[];

function isFormatSection(section: string): section is LogEventFormatSections {
    return FORMAT_SECTIONS.includes(section);
}

function formatSection(
    config: LoggerConfig,
    event: LogEvent,
    section: LogEventFormatSections,
): string {
    const value = event[section];
    const formatter = config.format?.[section];
    if (!formatter) {
        return String(value);
    }
    if (typeof formatter === "string") {
        // A replacer function, because "$" has special meaning in a replacement string
        return formatter.replace("${" + section + "}", () => String(value));
    }
    if (typeof formatter === "function") {
        return formatter(value);
    }
    console.error(formatter, config);
    throw new Error("Log Formatter invalid, must be string or function");
}

function formatLog(config: LoggerConfig, event: LogEvent): any[] {
    const parts: { text: string; prefix: string; isMessage: boolean }[] = [];
    const styles: string[] = [];
    let isStyleApplied = false;
    config.include.forEach((section) => {
        const isSection = isFormatSection(section);
        const style = isSection ? config.style?.[section] : undefined;
        const needsStyle = Boolean(style) || isStyleApplied;
        if (needsStyle) {
            styles.push(style || "");
        }
        isStyleApplied = Boolean(style);
        parts.push({
            text: isSection ? formatSection(config, event, section) : section,
            prefix: needsStyle ? "%c" : "",
            isMessage: section === "message",
        });
    });

    // Consoles only process "%" when there are more arguments after the first.
    // The message is never escaped, so that console.log style substitutions work.
    const args = [...styles, ...event.extras];
    const escape = (text: string) =>
        args.length > 0 ? text.replaceAll("%", "%%") : text;
    const output = parts
        .map(
            ({ text, prefix, isMessage }) =>
                prefix + (isMessage ? text : escape(text)),
        )
        .join(escape(nullishCoalesce(config.delimiter, " ")));
    return [output, ...args];
}
