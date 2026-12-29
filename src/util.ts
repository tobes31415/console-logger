function isPlainObject(value: any): boolean {
    if (typeof value !== "object" || value === null) {
        return false;
    }
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

/**
 * Merges the sources into the target. Nested plain objects are merged into copies,
 * so sources are never modified or shared. Everything else is assigned by reference.
 */
export function deepAssign(target: any, ...sources: any[]): any {
    sources.forEach((source) => {
        Object.entries(source ?? {}).forEach(([key, value]) => {
            if (isPlainObject(value)) {
                const existing = isPlainObject(target[key]) ? target[key] : {};
                target[key] = deepAssign({}, existing, value);
            } else {
                target[key] = value;
            }
        });
    });
    return target;
}

export function isNullorUndefined(value: any): boolean {
    return value === null || value === undefined;
}

export function nullishCoalesce<T>(
    value: T | null | undefined,
    replacement: T,
): T {
    return isNullorUndefined(value) ? replacement : value!;
}
