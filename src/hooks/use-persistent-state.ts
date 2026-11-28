"use client";

import { useCallback, useSyncExternalStore } from "react";

type Updater<T> = T | ((prev: T) => T);

const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function notify(key: string) {
    listeners.get(key)?.forEach((listener) => listener());
}

function read<T>(key: string, initial: T): T {
    const raw = window.localStorage.getItem(key);
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.value as T;

    let value = initial;
    if (raw !== null) {
        try {
            value = JSON.parse(raw) as T;
        } catch {
            value = initial;
        }
    }
    cache.set(key, { raw, value });
    return value;
}

/**
 * State that is saved to localStorage and shared by every component using the same key.
 * Hydration-safe: the server render and the first client render both use `initial`.
 * `initial` must be a stable reference (a module-level constant).
 */
export function usePersistentState<T>(key: string, initial: T) {
    const subscribe = useCallback(
        (listener: () => void) => {
            let set = listeners.get(key);
            if (!set) {
                set = new Set();
                listeners.set(key, set);
            }
            set.add(listener);

            const onStorage = (event: StorageEvent) => {
                if (event.key === key) listener();
            };
            window.addEventListener("storage", onStorage);

            return () => {
                set.delete(listener);
                window.removeEventListener("storage", onStorage);
            };
        },
        [key]
    );

    const value = useSyncExternalStore(
        subscribe,
        () => read(key, initial),
        () => initial
    );

    const setValue = useCallback(
        (update: Updater<T>) => {
            const prev = read(key, initial);
            const next =
                typeof update === "function" ? (update as (prev: T) => T)(prev) : update;
            window.localStorage.setItem(key, JSON.stringify(next));
            notify(key);
        },
        [key, initial]
    );

    return [value, setValue] as const;
}
