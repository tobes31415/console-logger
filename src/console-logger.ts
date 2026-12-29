import {
    NativeObservable,
    type NativeSubscriber,
} from "@tobes31415/basic-observables";
import { deepAssign } from "./util.js";

const APP_START_TIME = Date.now();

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

/**
 * Merges settings into the target. An undefined setting is skipped, so that
 * `{ logThreshold: options.level }` is safe when there is no level. The exceptions
 * are style and format, where undefined removes the default.
 */
function mergeConfig(
    target: Partial<LoggerConfig>,
    ...sources: (Partial<LoggerConfig> | undefined)[]
): any {
    const changes = sources.map((source) =>
        Object.fromEntries(
            Object.entries(source ?? {}).filter(
                ([key, value]) =>
                    value !== undefined || key === "style" || key === "format",
            ),
        ),
    );
    return deepAssign(target, ...changes);
}

const currentGlobalConfig: LoggerConfig = mergeConfig({}, DEFAULT_CONFIG);

const CHAINABLE_METHODS = [
    "map",
    "filter",
    "take",
    "drop",
    "takeUntil",
    "flatMap",
    "switchMap",
    "inspect",
    "catch",
    "finally",
] as const;

/**
 * Reports errors from subscribers with console.error, including after operators such
 * as filter. They would otherwise be uncaught, which ends a Node process, and a
 * failing log reporter shouldn't do that.
 */
function reportSubscriberErrors<T>(
    observable: NativeObservable<T>,
): NativeObservable<T> {
    const original: any = observable;
    const subscribe = observable.subscribe.bind(observable);
    const overrides: Record<string, unknown> &
        Pick<NativeObservable<T>, "subscribe"> = {
        subscribe: (observerOrNext = {}, options) => {
            const { next, error, complete } =
                typeof observerOrNext === "function"
                    ? { next: observerOrNext }
                    : observerOrNext;
            subscribe(
                {
                    next: (value) => callAndReport(() => next?.(value)),
                    error: (reason) =>
                        callAndReport(() => {
                            if (!error) {
                                throw reason;
                            }
                            error(reason);
                        }),
                    complete: () => callAndReport(() => complete?.()),
                },
                options,
            );
        },
    };
    CHAINABLE_METHODS.forEach((name) => {
        const method = original[name];
        overrides[name] = (...args: any[]) =>
            reportSubscriberErrors(method.apply(observable, args));
    });
    return Object.assign(observable, overrides);
}

function callAndReport(callback: () => void) {
    try {
        callback();
    } catch (reason) {
        console.error("Error in onLogEvent subscriber", reason);
    }
}

/** Reaches everyone who is subscribed, and is undefined when nobody is */
let logEventSubscriber: NativeSubscriber<LogEvent> | undefined;

/**
 * Emits every message that passes its logger's threshold. This is a native
 * Observable, or a stand-in where there isn't one. Use a signal to unsubscribe.
 */
export const onLogEvent: NativeObservable<LogEvent> = reportSubscriberErrors(
    new NativeObservable<LogEvent>((subscriber) => {
        logEventSubscriber = subscriber;
        subscriber.addTeardown(() => {
            // Someone may have subscribed again while this one was closing
            if (logEventSubscriber === subscriber) {
                logEventSubscriber = undefined;
            }
        });
    }),
);

/**
 * Changes the settings shared by all loggers, including ones that already exist.
 * Settings given to an individual logger take priority over these.
 */
export function customizeDefaultLogConfig(newConfig: Partial<LoggerConfig>) {
    mergeConfig(currentGlobalConfig, newConfig);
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
            const config: LoggerConfig = mergeConfig(
                {},
                currentGlobalConfig,
                currentConfig,
            );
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
    if (LEVEL_SEVERITY[level] < LEVEL_SEVERITY[config.logThreshold]) {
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
    logEventSubscriber?.next(logEvent);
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
    let isStyleApplied = false;
    const parts = config.include.map((section) => {
        const isSection = isFormatSection(section);
        const style = (isSection && config.style?.[section]) || "";
        // An empty style ends the previous one
        const needsStyle = style !== "" || isStyleApplied;
        isStyleApplied = style !== "";
        return {
            text: isSection ? formatSection(config, event, section) : section,
            style: needsStyle ? style : undefined,
            isMessage: section === "message",
        };
    });

    // Consoles only process "%" when there are more arguments after the first
    const hasArgs =
        event.extras.length > 0 ||
        parts.some(({ style }) => style !== undefined);
    const escape = (text: string) =>
        hasArgs ? text.replaceAll("%", "%%") : text;

    // Consoles match arguments to the text in order, so these have to line up
    const args: any[] = [];
    const extras = [...event.extras];
    const useExtras = (message: string) =>
        message.replace(/%(?:[%sdifjoOc]|$)/g, (match) => {
            if (match === "%%") {
                return match;
            }
            if (match === "%" || extras.length === 0) {
                return "%" + match;
            }
            args.push(extras.shift());
            return match;
        });

    const output = parts.map(({ text, style, isMessage }) => {
        if (style !== undefined) {
            args.push(style);
        }
        const prefix = style === undefined ? "" : "%c";
        if (isMessage) {
            return prefix + (hasArgs ? useExtras(text) : text);
        }
        return prefix + escape(text);
    });
    return [output.join(escape(config.delimiter)), ...args, ...extras];
}
