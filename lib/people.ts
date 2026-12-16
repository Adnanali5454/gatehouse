import { z } from "zod"
import type { Tier } from "@/lib/access"
import { TIERS } from "@/lib/access"
import { sql } from "@/lib/db"
import { Email } from "@/lib/http"

export interface Person {
  id: string
  email: string
  name: string | null
  tier: Tier
  blocked: boolean
  marketing_consent: boolean
  source: string
  notes: string
  request_count: number
  created_at: string
  last_request_at: string | null
  last_sign_in_at: string | null
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export async function findPerson(email: string): Promise<Person | null> {
  const rows = await sql`SELECT * FROM people WHERE lower(email) = ${normalizeEmail(email)}`
  return rows[0] || null
}

export async function getPerson(id: string): Promise<Person | null> {
  const rows = await sql`SELECT * FROM people WHERE id = ${id}`
  return rows[0] || null
}

/**
 * Find or create the person behind an email address. A new person starts as a lead. An existing
 * person keeps their tier; a name fills in only when missing, and consent only ever turns on here
 * (turning it off is the person's or the admin's explicit choice).
 */
export async function upsertPerson(input: { email: string; name?: string | null; consent?: boolean; source: string; tier?: Tier }, executor: any = sql): Promise<{ person: Person; created: boolean }> {
  const email = normalizeEmail(input.email)
  const rows = await executor`
    INSERT INTO people (email, name, marketing_consent, source, tier)
    VALUES (${email}, ${input.name?.trim() || null}, ${input.consent ?? false}, ${input.source}, ${input.tier ?? "lead"})
    ON CONFLICT ((lower(email))) DO UPDATE SET
      name = COALESCE(people.name, EXCLUDED.name),
      marketing_consent = people.marketing_consent OR EXCLUDED.marketing_consent
    RETURNING *, (xmax = 0) AS created`
  const { created, ...person } = rows[0]
  return { person, created }
}

export const PersonPatch = z
  .object({
    name: z.string().trim().max(200).nullable().optional(),
    tier: z.enum(TIERS).optional(),
    blocked: z.boolean().optional(),
    marketing_consent: z.boolean().optional(),
    notes: z.string().max(5000).optional(),
  })
  .strict()

export const PersonCreate = z
  .object({
    email: Email,
    name: z.string().trim().max(200).nullable().default(null),
    tier: z.enum(TIERS).default("member"),
    marketing_consent: z.boolean().default(false),
  })
  .strict()

export async function updatePerson(id: string, patch: z.infer<typeof PersonPatch>): Promise<Person | null> {
  const rows = await sql`
    UPDATE people SET
      name = CASE WHEN ${patch.name !== undefined} THEN ${patch.name ?? null} ELSE name END,
      tier = COALESCE(${patch.tier ?? null}, tier),
      blocked = COALESCE(${patch.blocked ?? null}::boolean, blocked),
      marketing_consent = COALESCE(${patch.marketing_consent ?? null}::boolean, marketing_consent),
      notes = COALESCE(${patch.notes ?? null}, notes)
    WHERE id = ${id} RETURNING *`
  if (rows[0] && patch.blocked) await sql`DELETE FROM member_sessions WHERE person_id = ${id}`
  return rows[0] || null
}

/** Delete a person and everything tied to them (sessions, links). Download history keeps the event without the person. */
export async function deletePerson(id: string): Promise<boolean> {
  return (await sql`DELETE FROM people WHERE id = ${id} RETURNING id`).length > 0
}

export async function listPeople(opts: { tier?: string; q?: string; limit?: number; offset?: number } = {}) {
  const tier = opts.tier && opts.tier !== "all" ? opts.tier : null
  const q = opts.q?.trim() ? `%${opts.q.trim().toLowerCase()}%` : null
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 5000)
  const offset = Math.max(opts.offset ?? 0, 0)
  const rows = await sql`
    SELECT p.*, COUNT(*) OVER()::int AS total_count FROM people p
    WHERE (${tier}::text IS NULL OR p.tier = ${tier})
      AND (${q}::text IS NULL OR lower(p.email) LIKE ${q} OR lower(COALESCE(p.name, '')) LIKE ${q})
    ORDER BY p.created_at DESC LIMIT ${limit} OFFSET ${offset}`
  return { people: rows.map(({ total_count, ...p }: any) => p as Person), total: rows[0]?.total_count ?? 0 }
}

/** The person's recent requests and downloads, for the admin detail view and the member dashboard. */
export async function personActivity(personId: string) {
  const requests = await sql`
    SELECT g.created_at, g.expires_at, g.uses, g.max_uses, r.title AS resource_title, k.title AS kit_title
    FROM access_grants g LEFT JOIN resources r ON r.id = g.resource_id LEFT JOIN kits k ON k.id = g.kit_id
    WHERE g.person_id = ${personId} ORDER BY g.created_at DESC LIMIT 50`
  const downloads = await sql`
    SELECT d.created_at, d.via, r.title, r.slug FROM download_events d LEFT JOIN resources r ON r.id = d.resource_id
    WHERE d.person_id = ${personId} ORDER BY d.created_at DESC LIMIT 50`
  return { requests, downloads }
}

/**
 * Parse a CSV of people: a header row with an `email` column, optional `name`, `tier` and `consent`.
 * Returns valid rows and the line numbers it skipped. Pure, so it is unit tested.
 */
export function parsePeopleCsv(text: string): { rows: Array<{ email: string; name: string | null; tier: Tier | null; consent: boolean }>; skipped: number[] } {
  const lines = parseCsv(text)
  if (lines.length === 0) return { rows: [], skipped: [] }
  const header = lines[0].map((h) => h.trim().toLowerCase())
  const at = (k: string) => header.indexOf(k)
  const iEmail = at("email")
  if (iEmail < 0) return { rows: [], skipped: lines.map((_, i) => i + 1) }
  const iName = at("name"), iTier = at("tier"), iConsent = at("consent")
  const rows: Array<{ email: string; name: string | null; tier: Tier | null; consent: boolean }> = []
  const skipped: number[] = []
  const seen = new Set<string>()
  lines.slice(1).forEach((cols, idx) => {
    const email = normalizeEmail(cols[iEmail] ?? "")
    if (!Email.safeParse(email).success || seen.has(email)) { if (cols.some((c) => c.trim())) skipped.push(idx + 2); return }
    seen.add(email)
    const tierRaw = (iTier >= 0 ? cols[iTier] : "")?.trim().toLowerCase()
    rows.push({
      email,
      name: iName >= 0 ? cols[iName]?.trim() || null : null,
      tier: (TIERS as readonly string[]).includes(tierRaw) ? (tierRaw as Tier) : null,
      consent: iConsent >= 0 ? /^(1|true|yes|y)$/i.test(cols[iConsent]?.trim() ?? "") : false,
    })
  })
  return { rows, skipped }
}

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  const s = text.replace(/^﻿/, "")
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ",") { row.push(field); field = "" }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++
      row.push(field); out.push(row); row = []; field = ""
    } else field += c
  }
  if (field !== "" || row.length) { row.push(field); out.push(row) }
  return out.filter((r) => r.some((c) => c.trim() !== ""))
}

/** Import parsed rows. Existing people keep their data; a tier in the file only ever raises a tier. */
export async function importPeople(rows: ReturnType<typeof parsePeopleCsv>["rows"], defaultTier: Tier) {
  let created = 0
  let updated = 0
  for (const r of rows) {
    const tier = r.tier ?? defaultTier
    const { person, created: isNew } = await upsertPerson({ email: r.email, name: r.name, consent: r.consent, source: "import", tier })
    if (isNew) created++
    else {
      const rank = { lead: 1, member: 2, vip: 3 } as const
      if (rank[tier] > rank[person.tier]) await sql`UPDATE people SET tier = ${tier} WHERE id = ${person.id}`
      updated++
    }
  }
  return { created, updated }
}

/** One CSV cell, safe for spreadsheets: quoted, and formulas neutralised. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
