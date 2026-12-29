import { filter } from "@tobes31415/basic-observables";
import {
    createLoggerFor,
    createNodeLoggerFor,
    type LogEvent,
    onLogEvent,
    customizeDefaultLogConfig,
    LogLevel,
    type LoggerConfig,
} from "./console-logger.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function worksForLogLevel(level: LogLevel) {
    it("works for " + level, () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const sub = onLogEvent.subscribe(subFn);

        const logger = createLoggerFor("banana");
        logger[level]("test");
        expect(count).toBe(1);
        expect(result).toBeTruthy();

        expect(result.level).toBe(level);

        sub.unsubscribe();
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
        const sub = onLogEvent.subscribe(subFn);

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

        sub.unsubscribe();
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
        const sub = onLogEvent.subscribe(subFn);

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
        sub.unsubscribe();
    });
    it("filters events at the individual logger level", () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const sub = onLogEvent.subscribe(subFn);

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

        sub.unsubscribe();
    });
    it("filters events at the individual logger level via constructor", () => {
        let result: LogEvent = undefined as any;
        let count: number = 0;
        const subFn = (event: LogEvent) => {
            count++;
            result = event;
        };
        const sub = onLogEvent.subscribe(subFn);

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

        sub.unsubscribe();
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
    it("stops sending events after unsubscribing", () => {
        let count = 0;
        const handler = () => {
            count++;
        };
        const subs = [
            onLogEvent.subscribe(handler),
            onLogEvent.subscribe({ next: handler }),
        ];
        const logger = createLoggerFor("banana");
        logger("one");
        expect(count).toBe(2);
        subs.forEach((sub) => sub.unsubscribe());
        logger("two");
        expect(count).toBe(2);
    });
    it("supports piping events through operators", () => {
        const namespaces: string[] = [];
        const sub = onLogEvent
            .pipe<LogEvent>(filter<LogEvent>((e) => e.namespace === "keep"))
            .subscribe((e: LogEvent) => {
                namespaces.push(e.namespace);
            });
        createLoggerFor("keep")("test");
        createLoggerFor("drop")("test");
        sub.unsubscribe();
        expect(namespaces).toEqual(["keep"]);
    });
    it("keeps subscribers that throw and reports the error", () => {
        const failure = new Error("subscriber failed");
        const report = vi.spyOn(console, "error").mockImplementation(() => {});
        let count = 0;
        const handler = () => {
            count++;
            throw failure;
        };
        const subs = [
            onLogEvent.subscribe(handler),
            onLogEvent.subscribe({ next: handler }),
        ];
        try {
            const logger = createLoggerFor("banana");
            logger("one");
            logger("two");
            expect(count).toBe(4);
            expect(report).toHaveBeenCalledTimes(4);
            expect(report.mock.lastCall).toContain(failure);
            subs.forEach((sub) => sub.unsubscribe());
            logger("three");
            expect(count).toBe(4);
        } finally {
            subs.forEach((sub) => sub.unsubscribe());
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
        const sub = onLogEvent.subscribe((event: LogEvent) => {
            events.push(event);
        });
        const logger = createNodeLoggerFor("banana");
        logger.config({ logThreshold: "error" });
        logger.warn("hidden");
        expect(console.warn).not.toBeCalled();
        logger.error("shown");
        expect(console.error).toHaveBeenCalledTimes(1);
        sub.unsubscribe();
        expect(events.map((event) => event.message)).toEqual(["shown"]);
    });
});
