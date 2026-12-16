import { z } from "zod"
import { ACCESS_LEVELS } from "@/lib/access"

/** Field rules shared by resources, kits and posts. */

export const Slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/, "Lowercase letters, digits and dashes")

export const HttpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((u) => /^https?:\/\/[^\s]+$/i.test(u), "Must start with http:// or https://")

export const Access = z.enum(ACCESS_LEVELS)

export { slugify } from "@/lib/slug"

export class SlugTakenError extends Error {
  constructor(what = "item") {
    super(`Another ${what} already uses this slug.`)
  }
}

export const isUniqueViolation = (err: unknown) => (err as { code?: string })?.code === "23505"

/** Tags: trimmed, lower-case, unique, at most 20 of up to 40 characters. */
export const Tags = z
  .array(z.string().trim().toLowerCase().min(1).max(40))
  .max(20)
  .default([])
  .transform((t) => Array.from(new Set(t)))
