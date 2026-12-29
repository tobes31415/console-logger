import type { LogEvent } from "./events.js";
import { LogLevel } from "./log-level.js";
import { deepAssign } from "./util.js";

/**
 * The sections of the log event controlled by the formatter
 */
export type LogEventFormatSections = keyof Omit<LogEvent, "extras">;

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
export function mergeConfig(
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

/**
 * Changes the settings shared by all loggers, including ones that already exist.
 * Settings given to an individual logger take priority over these.
 */
export function customizeDefaultLogConfig(newConfig: Partial<LoggerConfig>) {
    mergeConfig(currentGlobalConfig, newConfig);
}

/**
 * Applies an individual logger's settings on top of the ones shared by all loggers
 */
export function resolveConfig(
    config: Partial<LoggerConfig> | undefined,
): LoggerConfig {
    return mergeConfig({}, currentGlobalConfig, config);
}
