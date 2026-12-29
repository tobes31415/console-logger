import {
    NativeObservable,
    type NativeSubscriber,
} from "@tobes31415/basic-observables";
import type { LogLevel } from "./log-level.js";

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

export function emitLogEvent(event: LogEvent) {
    logEventSubscriber?.next(event);
}
