import { Prisma } from "@prisma/client";

export type Serialized<T> = T extends Prisma.Decimal
  ? number
  : T extends Date
  ? Date
  : T extends Array<infer U>
  ? Array<Serialized<U>>
  : T extends object
  ? { [K in keyof T]: Serialized<T[K]> }
  : T;

/**
 * Converts a Prisma Decimal, number, string, null, or undefined to a plain finite number.
 */
export function toNum(
  v: Prisma.Decimal | number | string | null | undefined,
  fallback = 0
): number {
  if (v === null || v === undefined) return fallback;
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Recursively converts Prisma.Decimal instances inside plain objects/arrays into JS numbers
 * so Next.js Server Components and API JSON responses serialize cleanly.
 */
export function serializeDecimals<T>(value: T): Serialized<T> {
  if (value === null || value === undefined) return value as Serialized<T>;
  if (value instanceof Prisma.Decimal) {
    return Number(value) as Serialized<T>;
  }
  if (value instanceof Date) {
    return value as Serialized<T>;
  }
  if (Array.isArray(value)) {
    return value.map((item) => serializeDecimals(item)) as Serialized<T>;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(value as Record<string, unknown>)) {
      out[k] = serializeDecimals(val);
    }
    return out as Serialized<T>;
  }
  return value as Serialized<T>;
}
