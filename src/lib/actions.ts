import type { z } from "zod";

/** Hasil standar server action. */
export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/** Pesan galat zod pertama dalam bahasa yang ramah. */
export function zodMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Input tidak valid";
  const field = issue.path.length ? `${issue.path.map(String).join(".")}: ` : "";
  return `${field}${issue.message}`;
}

/** Mengubah string kosong menjadi null. */
export function emptyToNull(v: unknown): unknown {
  if (v === undefined) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  return v;
}
