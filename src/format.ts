import type { LogEventFormatSections, LoggerConfig } from "./config.js";
import type { LogEvent } from "./events.js";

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

/**
 * Turns an event into arguments for the console
 */
export function formatLog(config: LoggerConfig, event: LogEvent): any[] {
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
