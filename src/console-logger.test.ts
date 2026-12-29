import {
    createLoggerFor,
    createNodeLoggerFor,
    type LogEvent,
    onLogEvent,
    customizeDefaultLogConfig,
    LogLevel,
    type LoggerConfig,
} from "./index.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function worksForLogLevel(level: LogLevel) {
    it("works for " + level, () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const controller = new AbortController();
        onLogEvent.subscribe(subFn, { signal: controller.signal });

        const logger = createLoggerFor("banana");
        logger[level]("test");
        expect(count).toBe(1);
        expect(result).toBeTruthy();

        expect(result.level).toBe(level);

        controller.abort();
    });
}

describe("console-logger", () => {
    it("generates events", () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const controller = new AbortController();
        onLogEvent.subscribe(subFn, { signal: controller.signal });

        const logger = createLoggerFor("banana");
        logger("test");
        expect(count).toBe(1);
        expect(result).toBeTruthy();
        expect(result.time).toBeTruthy();
        expect(result.uptime).toBeGreaterThanOrEqual(0);

        delete (result as any).time;
        delete (result as any).uptime;

        expect(result).toEqual({
            namespace: "banana",
            level: "debug",
            message: "test",
            extras: [],
        });

        controller.abort();
    });
    worksForLogLevel(LogLevel.debug);
    worksForLogLevel(LogLevel.error);
    worksForLogLevel(LogLevel.info);
    worksForLogLevel(LogLevel.warn);
    it("filters events at the global level", () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const controller = new AbortController();
        onLogEvent.subscribe(subFn, { signal: controller.signal });

        const logger = createLoggerFor("banana");
        customizeDefaultLogConfig({ logThreshold: LogLevel.warn });
        logger("test1");
        logger.warn("test2");

        expect(count).toBe(1);
        expect(result).toBeTruthy();
        expect(result.time).toBeTruthy();
        expect(result.uptime).toBeGreaterThanOrEqual(0);

        delete (result as any).time;
        delete (result as any).uptime;

        expect(result).toEqual({
            namespace: "banana",
            level: "warn",
            message: "test2",
            extras: [],
        });

        customizeDefaultLogConfig({ logThreshold: LogLevel.debug });
        controller.abort();
    });
    it("filters events at the individual logger level", () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const controller = new AbortController();
        onLogEvent.subscribe(subFn, { signal: controller.signal });

        const logger = createLoggerFor("banana");
        logger.config({ logThreshold: LogLevel.warn });
        logger("test1");
        logger.warn("test2");

        expect(count).toBe(1);
        expect(result).toBeTruthy();
        expect(result.time).toBeTruthy();
        expect(result.uptime).toBeGreaterThanOrEqual(0);

        delete (result as any).time;
        delete (result as any).uptime;

        expect(result).toEqual({
            namespace: "banana",
            level: "warn",
            message: "test2",
            extras: [],
        });

        controller.abort();
    });
    it("filters events at the individual logger level via constructor", () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const controller = new AbortController();
        onLogEvent.subscribe(subFn, { signal: controller.signal });

        const logger = createLoggerFor("banana", {
            logThreshold: LogLevel.warn,
        });
        logger("test1");
        logger.warn("test2");

        expect(count).toBe(1);
        expect(result).toBeTruthy();
        expect(result.time).toBeTruthy();
        expect(result.uptime).toBeGreaterThanOrEqual(0);

        delete (result as any).time;
        delete (result as any).uptime;

        expect(result).toEqual({
            namespace: "banana",
            level: "warn",
            message: "test2",
            extras: [],
        });

        controller.abort();
    });
    it("support for literals", () => {
        const testConfig: Partial<LoggerConfig> = {
            style: {
                namespace: "namespace-style",
                uptime: "uptime-style",
                message: "message-style",
                time: "time-style",
                level: "level-style",
            },
            format: {
                namespace: "namespace-format",
                uptime: "uptime-format",
                message: "message-format",
                time: "time-format",
                level: "level-format",
            },
            delimiter: "#",
            include: ["level", "This is a literal", "message"],
        };
        const logger = createLoggerFor("banana", testConfig);
        const result = logger("test", 1, 2, 3);
        expect(result).toBeTruthy();
        expect(result).toEqual([
            "%clevel-format#%cThis is a literal#%cmessage-format",
            "level-style",
            "",
            "message-style",
            1,
            2,
            3,
        ]);
    });
    it("formats logs", () => {
        const testConfig: Partial<LoggerConfig> = {
            style: {
                namespace: "namespace-style",
                uptime: "uptime-style",
                message: "message-style",
                time: "time-style",
                level: "level-style",
            },
            format: {
                namespace: "namespace-format",
                uptime: "uptime-format",
                message: "message-format",
                time: "time-format",
                level: "level-format",
            },
            delimiter: "#",
            include: ["level", "message", "namespace", "time", "uptime"],
        };
        const logger = createLoggerFor("banana", testConfig);
        const result = logger("test", 1, 2, 3);
        expect(result).toBeTruthy();
        expect(result).toEqual([
            "%clevel-format#%cmessage-format#%cnamespace-format#%ctime-format#%cuptime-format",
            "level-style",
            "message-style",
            "namespace-style",
            "time-style",
            "uptime-style",
            1,
            2,
            3,
        ]);
    });
    it("Style gets reset", () => {
        const testConfig: Partial<LoggerConfig> = {
            style: {
                namespace: undefined,
                uptime: undefined,
                message: undefined,
                time: "time-style",
                level: "level-style",
            },
            format: {
                namespace: "namespace-format",
                uptime: "uptime-format",
                message: "message-format",
                time: "time-format",
                level: "level-format",
            },
            delimiter: "#",
            include: ["level", "message", "namespace", "time", "uptime"],
        };
        const logger = createLoggerFor("banana", testConfig);
        const result = logger("test", 1, 2, 3);
        expect(result).toBeTruthy();
        expect(result).toEqual([
            "%clevel-format#%cmessage-format#namespace-format#%ctime-format#%cuptime-format",
            "level-style",
            "",
            "time-style",
            "",
            1,
            2,
            3,
        ]);
    });
    it("Default delimiter is a space", () => {
        const testConfig: Partial<LoggerConfig> = {
            style: {
                namespace: "",
                uptime: "",
            },
            format: {
                namespace: "namespace-format",
                uptime: "uptime-format",
            },
            delimiter: undefined,
            include: ["namespace", "uptime"],
        };
        const logger = createLoggerFor("banana", testConfig);
        const result = logger("test");
        expect(result).toBeTruthy();
        expect(result).toEqual(["namespace-format uptime-format"]);
    });
    it("throws an error for invalid formatter", () => {
        const testConfig: any = {
            format: {
                namespace: true,
            },
            include: ["namespace"],
        };
        const logger = createLoggerFor("banana", testConfig);
        expect(() => logger("test", 1, 2, 3)).toThrow();
    });
    it("missing formatter defaults to value", () => {
        const testConfig: Partial<LoggerConfig> = {
            style: {
                namespace: undefined,
            },
            format: {
                namespace: undefined,
            },
            include: ["namespace"],
        };
        const logger = createLoggerFor("banana", testConfig);
        const result = logger("test");
        expect(result).toBeTruthy();
        expect(result).toEqual(["banana"]);
    });
    it("missing format section defaults to value", () => {
        const testConfig: Partial<LoggerConfig> = {
            style: {
                namespace: undefined,
            },
            format: undefined,
            include: ["namespace"],
        };
        const logger = createLoggerFor("banana", testConfig);
        const result = logger("test");
        expect(result).toBeTruthy();
        expect(result).toEqual(["banana"]);
    });
    it("does not leak one logger's config into others", () => {
        const include = ["namespace"];
        const other = createLoggerFor("other", { include });
        const before = other("test");
        const custom = createLoggerFor("custom", {
            style: { namespace: "color: red" },
            format: { namespace: "<${namespace}>" },
        });
        custom("test");
        expect(other("test")).toEqual(before);
    });
    it("keeps earlier global settings when customized again", () => {
        customizeDefaultLogConfig({ logThreshold: LogLevel.warn });
        customizeDefaultLogConfig({ delimiter: "|" });
        try {
            const logger = createLoggerFor("banana");
            expect(logger("test")).toEqual([]);
        } finally {
            customizeDefaultLogConfig({
                logThreshold: LogLevel.debug,
                delimiter: " ",
            });
        }
    });
    it("keeps $ patterns in messages intact", () => {
        const logger = createLoggerFor("banana", { include: ["message"] });
        expect(logger("cost $& and $$5")).toEqual(["cost $& and $$5"]);
    });
    it("treats names inherited from Object as literals", () => {
        const logger = createLoggerFor("banana", {
            include: ["constructor", "message"],
        });
        expect(logger("test")).toEqual(["constructor test"]);
    });
    it("treats extras as a literal", () => {
        const logger = createLoggerFor("banana", {
            include: ["extras", "message"],
        });
        expect(logger("test", 1)).toEqual(["extras test", 1]);
    });
    it("escapes % outside the message when the console will format it", () => {
        const logger = createLoggerFor("50%d", {
            include: ["namespace", "100%s", "message"],
            style: { namespace: "color: red" },
        });
        expect(logger("test")).toEqual([
            "%c[50%%d] %c100%%s test",
            "color: red",
            "",
        ]);
    });
    it("leaves % alone when there is nothing for the console to format", () => {
        const logger = createLoggerFor("50%d", {
            include: ["namespace", "message"],
            style: { namespace: undefined },
        });
        expect(logger("test")).toEqual(["[50%d] test"]);
    });
    it("supports console substitutions in the message", () => {
        const logger = createLoggerFor("banana", { include: ["message"] });
        expect(logger("user %s", "bob")).toEqual(["user %s", "bob"]);
    });
    it("stops sending events when the signal is aborted", () => {
        const controller = new AbortController();
        const { signal } = controller;
        const handler = vi.fn();
        const other = vi.fn();
        const otherController = new AbortController();
        onLogEvent.subscribe(handler, { signal });
        onLogEvent.subscribe({ next: handler }, { signal });
        onLogEvent.filter(() => true).subscribe(handler, { signal });
        onLogEvent.subscribe(other, { signal: otherController.signal });
        const logger = createLoggerFor("banana");
        logger("one");
        expect(handler).toHaveBeenCalledTimes(3);
        controller.abort();
        logger("two");
        otherController.abort();
        logger("three");
        expect(handler).toHaveBeenCalledTimes(3);
        expect(other).toHaveBeenCalledTimes(2);
    });
    it("can be subscribed to again after everyone has left", () => {
        const logger = createLoggerFor("banana");
        const handler = vi.fn();
        const first = new AbortController();
        const second = new AbortController();
        // Subscribing while the last subscriber is leaving
        first.signal.addEventListener("abort", () => {
            onLogEvent.subscribe(handler, { signal: second.signal });
        });
        onLogEvent.subscribe(() => {}, { signal: first.signal });
        first.abort();
        logger("one");
        expect(handler).toHaveBeenCalledTimes(1);
        second.abort();
    });
    it("supports chaining operators", async () => {
        const messages = onLogEvent
            .filter((event) => event.namespace === "keep")
            .map((event) => event.message)
            .take(2)
            .toArray();
        createLoggerFor("keep")("one");
        createLoggerFor("drop")("two");
        createLoggerFor("keep")("three");
        expect(await messages).toEqual(["one", "three"]);
    });
    it("reports errors from subscribers and keeps them subscribed", () => {
        const report = vi.spyOn(console, "error").mockImplementation(() => {});
        const controller = new AbortController();
        const { signal } = controller;
        const failure = new Error("subscriber failed");
        const handler = vi.fn(() => {
            throw failure;
        });
        try {
            onLogEvent.subscribe(handler, { signal });
            onLogEvent.subscribe({ next: handler }, { signal });
            onLogEvent
                .filter(() => true)
                .map((event) => event.message)
                .subscribe(handler, { signal });
            const logger = createLoggerFor("banana");
            logger("one");
            logger("two");
            expect(handler).toHaveBeenCalledTimes(6);
            expect(report).toHaveBeenCalledTimes(6);
            expect(report.mock.lastCall).toContain(failure);
        } finally {
            controller.abort();
            report.mockRestore();
        }
    });
    it("reports errors from operators unless they are handled", () => {
        const report = vi.spyOn(console, "error").mockImplementation(() => {});
        const failure = new Error("operator failed");
        const fail = () => {
            throw failure;
        };
        const onError = vi.fn();
        try {
            onLogEvent.filter(fail).subscribe(() => {});
            onLogEvent.map(fail).subscribe({ error: onError });
            createLoggerFor("banana")("test");
            expect(report).toHaveBeenCalledTimes(1);
            expect(report.mock.lastCall).toContain(failure);
            expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
        } finally {
            report.mockRestore();
        }
    });
    it.each([
        ["user %s", ["bob", 1], "user %s", ["bob"], [1]],
        ["%s is %d", ["bob"], "%s is %%d", ["bob"], []],
        ["50%d", [], "50%%d", [], []],
        ["100%", [], "100%%", [], []],
        ["100%% %s", ["bob"], "100%% %s", ["bob"], []],
        ["%cred", ["color: red"], "%cred", ["color: red"], []],
    ])(
        "matches values to %j when a styled section follows",
        (message, extras, text, used, unused) => {
            const logger = createLoggerFor("banana", {
                include: ["level", "message", "namespace"],
                style: { level: "level-style", namespace: "name-style" },
                delimiter: "",
            });
            expect(logger(message, ...extras)).toEqual([
                `%cDEBUG%c${text}%c[banana]`,
                "level-style",
                "",
                ...used,
                "name-style",
                ...unused,
            ]);
        },
    );
    it("uses the global settings in place of undefined ones", () => {
        customizeDefaultLogConfig({
            logThreshold: "warn",
            defaultLogLevel: "error",
            include: ["namespace", "level"],
            delimiter: "|",
            style: { namespace: undefined, level: undefined },
        });
        const unset = {
            logThreshold: undefined,
            defaultLogLevel: undefined,
            include: undefined,
            delimiter: undefined,
        };
        try {
            customizeDefaultLogConfig(unset);
            const logger = createLoggerFor("banana", unset);
            logger.config(unset);
            expect(logger.info("test")).toEqual([]);
            expect(logger("test")).toEqual(["[banana]|ERROR"]);
        } finally {
            customizeDefaultLogConfig({
                logThreshold: "debug",
                defaultLogLevel: "debug",
                include: ["namespace", "uptime", "-", "message"],
                delimiter: " ",
                style: { namespace: "color: dimgray", level: "color: dimgray" },
            });
        }
    });
    it("prints the namespace, uptime and message by default", async () => {
        // A fresh copy, because other tests change the global settings
        vi.resetModules();
        const fresh = await import("./index.js");
        const [text, ...args] = fresh.createLoggerFor("banana")("test", 1);
        expect(text).toMatch(/^%c\[banana\] %c\d+(\.\d+)?s %c- test$/);
        expect(args).toEqual(["color: dimgray", "color: darkgray", "", 1]);
    });
    it("has a default format and style for every section", () => {
        vi.useFakeTimers({ now: new Date("2026-01-31T12:00:00.000Z") });
        const controller = new AbortController();
        const events: LogEvent[] = [];
        onLogEvent.subscribe((event) => events.push(event), {
            signal: controller.signal,
        });
        try {
            const result = createLoggerFor("banana", {
                include: ["level", "time", "uptime", "namespace", "message"],
            }).warn("test");
            const uptime = events[0].uptime / 1000;
            expect(result).toEqual([
                `%cWARN %c2026-01-31T12:00:00.000Z %c${uptime}s %c[banana] %ctest`,
                "color: dimgray",
                "color: lightgray",
                "color: darkgray",
                "color: dimgray",
                "",
            ]);
        } finally {
            controller.abort();
            vi.useRealTimers();
        }
    });
    it("sends the current time and uptime in events", () => {
        const start = new Date("2100-01-01T00:00:00.000Z");
        vi.useFakeTimers({ now: start });
        const controller = new AbortController();
        const events: LogEvent[] = [];
        onLogEvent.subscribe((event) => events.push(event), {
            signal: controller.signal,
        });
        try {
            const logger = createLoggerFor("banana");
            logger("one");
            vi.advanceTimersByTime(1500);
            logger("two");
            const [one, two] = events;
            expect(one.time).toEqual(start);
            expect(two.time.getTime() - one.time.getTime()).toBe(1500);
            expect(two.uptime - one.uptime).toBe(1500);
            // Counted from when the library loaded, not from 1970
            expect(one.uptime).toBeGreaterThan(0);
            expect(one.uptime).toBeLessThan(start.getTime());
        } finally {
            controller.abort();
            vi.useRealTimers();
        }
    });
    it("orders levels as debug, info, warn, error", () => {
        const levels = ["debug", "info", "warn", "error"] as const;
        levels.forEach((logThreshold, index) => {
            const logger = createLoggerFor("banana", { logThreshold });
            const printed = levels.filter(
                (level) => logger[level]("test").length > 0,
            );
            expect(printed).toEqual(levels.slice(index));
        });
    });
    it("keeps earlier settings when a logger is configured again", () => {
        const logger = createLoggerFor("banana", { include: ["message"] });
        logger.config({ logThreshold: "warn" });
        logger.config({ style: { message: "color: red" } });
        expect(logger.info("test")).toEqual([]);
        expect(logger.warn("test")).toEqual(["%ctest", "color: red"]);
    });
    it("escapes % in the delimiter", () => {
        const logger = createLoggerFor("banana", {
            include: ["message", "end"],
            delimiter: "%s",
        });
        expect(logger("test", 1)).toEqual(["test%%send", 1]);
    });
    it.each<[string, (source: typeof onLogEvent) => typeof onLogEvent]>([
        ["map", (source) => source.map((event) => event)],
        ["filter", (source) => source.filter(() => true)],
        ["take", (source) => source.take(1)],
        ["drop", (source) => source.drop(0)],
        ["takeUntil", (source) => source.takeUntil(source.filter(() => false))],
        ["flatMap", (source) => source.flatMap((event) => [event])],
        ["switchMap", (source) => source.switchMap((event) => [event])],
        ["inspect", (source) => source.inspect()],
        ["catch", (source) => source.catch(() => [])],
        ["finally", (source) => source.finally(() => {})],
    ])("reports errors from subscribers after %s", (_name, operator) => {
        const report = vi.spyOn(console, "error").mockImplementation(() => {});
        const controller = new AbortController();
        const failure = new Error("subscriber failed");
        try {
            operator(onLogEvent).subscribe(
                () => {
                    throw failure;
                },
                { signal: controller.signal },
            );
            createLoggerFor("banana")("test");
            expect(report).toHaveBeenCalledTimes(1);
            expect(report.mock.lastCall).toContain(failure);
        } finally {
            controller.abort();
            report.mockRestore();
        }
    });
    it("accepts log levels as plain strings", () => {
        const logger = createLoggerFor("banana", { logThreshold: "warn" });
        expect(logger.info("test")).toEqual([]);
        expect(logger.warn("test")).not.toEqual([]);
    });
});

describe("createNodeLoggerFor", () => {
    const levels = Object.values(LogLevel);
    const include = ["namespace", "message"];

    beforeEach(() => {
        levels.forEach((level) =>
            vi.spyOn(console, level).mockImplementation(() => {}),
        );
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each(levels)("prints %s messages to the matching method", (level) => {
        const logger = createNodeLoggerFor("banana", { include });
        expect(logger[level]("potato", { abc: 123 })).toBe(undefined);
        const expected = createLoggerFor("banana", { include });
        expect(vi.mocked(console[level]).mock.calls).toEqual([
            expected("potato", { abc: 123 }),
        ]);
        levels
            .filter((other) => other !== level)
            .forEach((other) => expect(console[other]).not.toBeCalled());
    });
    it("uses the default level when called directly", () => {
        const logger = createNodeLoggerFor("banana", {
            defaultLogLevel: "warn",
        });
        logger("test");
        expect(console.warn).toHaveBeenCalledTimes(1);
        expect(console.debug).not.toBeCalled();
    });
    it("prints and emits nothing when filtered", () => {
        const events: LogEvent[] = [];
        const controller = new AbortController();
        onLogEvent.subscribe(
            (event) => {
                events.push(event);
            },
            { signal: controller.signal },
        );
        const logger = createNodeLoggerFor("banana");
        logger.config({ logThreshold: "error" });
        logger.warn("hidden");
        expect(console.warn).not.toBeCalled();
        logger.error("shown");
        expect(console.error).toHaveBeenCalledTimes(1);
        controller.abort();
        expect(events.map((event) => event.message)).toEqual(["shown"]);
    });
});
