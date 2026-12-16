import { z } from "zod"
import type { AccessLevel } from "@/lib/access"
import { sql } from "@/lib/db"
import { Access, HttpUrl, isUniqueViolation, Slug, SlugTakenError } from "@/lib/fields"
import { getResource, resourceIssues, type Resource } from "@/lib/resources"

export interface Kit {
  id: string
  slug: string
  title: string
  summary: string
  thumbnail_url: string | null
  access: AccessLevel
  status: "draft" | "published" | "archived"
  sort_order: number
  request_count: number
  created_at: string
  updated_at: string
  resource_ids: string[]
}

export const KitInput = z
  .object({
    title: z.string().trim().min(1).max(200),
    slug: Slug,
    summary: z.string().trim().max(2000).default(""),
    thumbnail_url: HttpUrl.nullable().default(null),
    access: Access.default("email"),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
    sort_order: z.number().int().min(-10000).max(10000).default(0),
    resource_ids: z.array(z.uuid()).max(100).default([]),
  })
  .strict()
export type KitInput = z.infer<typeof KitInput>

const SELECT = `
  SELECT k.*, COALESCE(array_agg(i.resource_id ORDER BY i.position) FILTER (WHERE i.resource_id IS NOT NULL), '{}') AS resource_ids
  FROM kits k LEFT JOIN kit_items i ON i.kit_id = k.id`

export async function listKits(opts: { status?: Kit["status"] | "all" } = {}): Promise<Kit[]> {
  const status = opts.status && opts.status !== "all" ? opts.status : null
  return sql.query(`${SELECT} WHERE ($1::text IS NULL OR k.status = $1) GROUP BY k.id ORDER BY k.sort_order, k.created_at DESC`, [status])
}

export async function getKit(idOrSlug: string): Promise<Kit | null> {
  const isId = /^[0-9a-f-]{36}$/i.test(idOrSlug)
  const rows = await sql.query(`${SELECT} WHERE ${isId ? "k.id = $1::uuid" : "k.slug = $1"} GROUP BY k.id`, [idOrSlug])
  return rows[0] || null
}

/** The kit's resources that are published and deliverable, in kit order. */
export async function kitResources(kit: Pick<Kit, "resource_ids">): Promise<Resource[]> {
  const out: Resource[] = []
  for (const id of kit.resource_ids) {
    const r = await getResource(id)
    if (r && r.status === "published" && resourceIssues(r, !!r.file).length === 0) out.push(r)
  }
  return out
}

async function setItems(tx: any, kitId: string, ids: string[]) {
  await tx`DELETE FROM kit_items WHERE kit_id = ${kitId}`
  const unique = Array.from(new Set(ids))
  for (let i = 0; i < unique.length; i++) {
    await tx`INSERT INTO kit_items (kit_id, resource_id, position) VALUES (${kitId}, ${unique[i]}, ${i})`
  }
}

export async function createKit(input: KitInput): Promise<Kit> {
  try {
    const id = await sql.transaction(async (tx) => {
      const rows = await tx`
        INSERT INTO kits (slug, title, summary, thumbnail_url, access, status, sort_order)
        VALUES (${input.slug}, ${input.title}, ${input.summary}, ${input.thumbnail_url}, ${input.access}, ${input.status}, ${input.sort_order})
        RETURNING id`
      await setItems(tx, rows[0].id, input.resource_ids)
      return rows[0].id as string
    })
    return (await getKit(id))!
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlugTakenError("kit")
    throw err
  }
}

export async function updateKit(id: string, input: KitInput): Promise<Kit | null> {
  try {
    const found = await sql.transaction(async (tx) => {
      const rows = await tx`
        UPDATE kits SET slug = ${input.slug}, title = ${input.title}, summary = ${input.summary},
          thumbnail_url = ${input.thumbnail_url}, access = ${input.access}, status = ${input.status},
          sort_order = ${input.sort_order}, updated_at = NOW()
        WHERE id = ${id} RETURNING id`
      if (!rows[0]) return false
      await setItems(tx, id, input.resource_ids)
      return true
    })
    return found ? getKit(id) : null
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlugTakenError("kit")
    throw err
  }
}

export async function deleteKit(id: string): Promise<boolean> {
  return (await sql`DELETE FROM kits WHERE id = ${id} RETURNING id`).length > 0
}
