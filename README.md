# Console-Logger

A JavaScript console log formatter that keeps the correct line number in browser consoles. It can also forward logs to other log reporters, so you get the benefit of both.

## Installation

```sh
npm install @tobes31415/console-logger
```

The package is ESM only. It needs Node 24, Chrome 134, Firefox 141 or Safari 27.3, or later.

## Basic usage

### In the browser

`createLoggerFor` returns arguments for you to spread into a console call. Because your code makes the call, the console shows your line number instead of the library's.

```ts
import { createLoggerFor } from "@tobes31415/console-logger";

const logger = createLoggerFor("My Module Name");

console.log(...logger("This is a test", 123, "abc"));
// [My Module Name] 0.5s - This is a test 123 abc

console.warn(...logger.warn("This is a warning"));
```

### In Node

The Node console doesn't show line numbers, so `createNodeLoggerFor` prints directly.

```ts
import { createNodeLoggerFor } from "@tobes31415/console-logger";

const log = createNodeLoggerFor("My Module Name");

log.info("potato", { abc: 123 });
// [My Module Name] 0.5s - potato { abc: 123 }
```

- In a browser, or with an inspector attached to Node, the line number points at this library. Use `createLoggerFor` there.
- Node ignores the CSS in `style`, so the output has no color.

`createLoggerFor` also works in Node, but a message below the threshold prints a blank line there, because `console.log()` with no arguments still ends the line.

## Forwarding log events

Subscribers receive every message that passes its logger's threshold, from both kinds of logger.

```ts
import { onLogEvent } from "@tobes31415/console-logger";

const controller = new AbortController();

onLogEvent
    .filter((event) => event.level === "error")
    .subscribe(
        (event) => {
            // Send the event to a server or something
            navigator.sendBeacon("/logs", JSON.stringify(event));
        },
        { signal: controller.signal },
    );

// Later, to stop receiving events
controller.abort();
```

`onLogEvent` is a [native `Observable`](https://wicg.github.io/observable/) in browsers that have one. Elsewhere, such as in Node, it is a stand-in from [basic-observables](https://github.com/tobes31415/basic-observables) that behaves the same way, with the same operators.

If a subscriber or an operator throws, the error is reported with `console.error` instead of being left uncaught, so it doesn't end a Node process. A subscriber that throws keeps receiving events.

### Async subscribers

Nothing waits for a promise that your callback returns, and its errors aren't reported for you. **In Node, a rejected promise that you don't handle ends the process by default**, so one failed request could take your application down. Always catch the errors:

```ts
import { onLogEvent } from "@tobes31415/console-logger";

onLogEvent.subscribe(async (event) => {
    try {
        await fetch("https://example.com/logs", {
            method: "POST",
            body: JSON.stringify(event),
        });
    } catch (reason) {
        console.error("Could not send the log", reason);
    }
});
```

### Don't use a logger inside a subscriber

**A message logged from inside a subscriber is sent to that subscriber again.** That repeats until the stack overflows, or forever if you log after an `await`. This includes any function that your subscriber calls. Use `console` directly there, as in the example above.

## Customizing all loggers

This also affects loggers that already exist. Settings given to an individual logger take priority.

```ts
import { customizeDefaultLogConfig } from "@tobes31415/console-logger";

customizeDefaultLogConfig({
    format: {
        uptime: (ms) => Math.round(ms / 1000) + "s",
    },
    style: {
        uptime: "color: green",
    },
});
```

## Customizing individual loggers

Pass a config when creating the logger, or call `config` later.

```ts
import { createLoggerFor } from "@tobes31415/console-logger";

const logger = createLoggerFor("My Module Name", {
    include: ["level", "namespace", "message"],
});

logger.config({ logThreshold: "warn" });

console.log(...logger("This does not get logged"));
console.warn(...logger.warn("This one does get logged"));
```

## Configuration

Every setting is optional, and one that is `undefined` is ignored. The exceptions are `style` and `format`: set those, or a section in them, to `undefined` to remove the default.

| Setting           | Default                                   | Purpose                                                                          |
| ----------------- | ----------------------------------------- | -------------------------------------------------------------------------------- |
| `logThreshold`    | `"debug"`                                 | Ignore messages below this level. The order is `debug`, `info`, `warn`, `error`. |
| `defaultLogLevel` | `"debug"`                                 | The level used when you call the logger directly, as in `logger("message")`.     |
| `include`         | `["namespace", "uptime", "-", "message"]` | What to print, in order. Anything that isn't a section name is printed as is.    |
| `delimiter`       | `" "`                                     | Text placed between the included items.                                          |
| `format`          | See below                                 | How to print each section: a function, or a string such as `"[${namespace}]"`.   |
| `style`           | Shades of gray, except for `message`      | CSS for each section.                                                            |

The sections are:

| Section     | Value passed to `format`              | Default output             |
| ----------- | ------------------------------------- | -------------------------- |
| `namespace` | The name given to the logger          | `[My Module Name]`         |
| `message`   | The message                           | The message                |
| `level`     | The log level                         | `WARN`                     |
| `time`      | A `Date`                              | `2026-01-31T12:00:00.000Z` |
| `uptime`    | Milliseconds since the library loaded | `0.5s`                     |

Messages support the console's own substitutions, so `logger("Hello %s", name)` works. One without a matching value is printed as is.

## API

| Export                                    | Description                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `createLoggerFor(namespace, config?)`     | Creates a `Logger`, which returns console arguments.                                                    |
| `createNodeLoggerFor(namespace, config?)` | Creates a `NodeLogger`, which prints directly.                                                          |
| `customizeDefaultLogConfig(config)`       | Changes the settings shared by all loggers.                                                             |
| `onLogEvent`                              | A native-style observable of `LogEvent`. Use a `signal` to unsubscribe.                                 |
| `LogLevel`                                | The log levels, as constants (`LogLevel.warn`) and as a type. Plain strings such as `"warn"` work too.  |
| `Logger`, `NodeLogger`                    | Types. Call directly, or use `debug`, `info`, `warn` or `error`. Use `config` to change settings.       |
| `LoggerConfig`                            | Type of the settings described above.                                                                   |
| `LogEvent`                                | Type of an event: `message`, `extras` (the other arguments), `namespace`, `level`, `time` and `uptime`. |
| `LogEventFormatSections`                  | Type of the section names.                                                                              |

## Upgrading from 2.x

- The CommonJS file `lib/log-commonjs.min.js` is gone. It couldn't be imported by package name, so this only matters if you loaded the file directly.
- Node 24 or later is required.
- `onLogEvent` now follows the native `Observable` interface:
    - `subscribe` returns nothing. Pass `{ signal }` instead of calling `unsubscribe()`, which had no effect in 2.x.
    - `subscribe(next, error, complete)` isn't supported. Pass an observer object instead.
    - `pipe` is gone. Use methods such as `.filter(fn)` and `.map(fn)`. To use the operators from basic-observables, wrap it first: `from(onLogEvent).pipe(...)`.
- If you also use `@tobes31415/basic-observables` or `@tobes31415/dispose` directly, upgrade them to 3 and 6 at the same time. Cleanup handlers added through dispose 5 are silently ignored by version 6.
- `LogLevel` is no longer an enum. `LogLevel.warn` still works as a value, but use `"warn"` or `typeof LogLevel.warn` if you used it as a type.
- One logger's `style` and `format` no longer affect other loggers.
- Calling `customizeDefaultLogConfig` again keeps the settings from earlier calls.
- A subscriber that throws is no longer dropped. Its error is reported with `console.error`.
- A setting that is `undefined` is ignored. Before, `logThreshold: undefined` turned filtering off. `style` and `format` work as before.
- A substitution such as `%s` in a message always gets the value you passed. Before, it could get the style of a section that came after the message.
- A `%` in a namespace, literal, delimiter or formatted section is printed as is. Only messages support console substitutions.

## Thank you

Big thank you to Macadamian Technologies for donating time towards this open source project :-)
