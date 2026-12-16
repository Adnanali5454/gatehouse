import crypto from "crypto"
import { z } from "zod"
import type { AccessLevel } from "@/lib/access"
import { sql } from "@/lib/db"
import { Access, HttpUrl, isUniqueViolation, Slug, SlugTakenError, Tags } from "@/lib/fields"

export type ResourceStatus = "draft" | "published" | "archived"

export interface Resource {
  id: string
  slug: string
  title: string
  summary: string
  description: string
  category: string
  tags: string[]
  thumbnail_url: string | null
  access: AccessLevel
  delivery: "file" | "url"
  external_url: string | null
  status: ResourceStatus
  featured: boolean
  sort_order: number
  request_count: number
  download_count: number
  created_at: string
  updated_at: string
  file: { file_name: string; size_bytes: number; content_type: string; uploaded_at: string } | null
}

export const MAX_FILE_BYTES = Number(process.env.MAX_UPLOAD_MB || 50) * 1024 * 1024

export const ResourceInput = z
  .object({
    title: z.string().trim().min(1).max(200),
    slug: Slug,
    summary: z.string().trim().max(400).default(""),
    description: z.string().max(20000).default(""),
    category: z.string().trim().max(60).default(""),
    tags: Tags,
    thumbnail_url: HttpUrl.nullable().default(null),
    access: Access.default("email"),
    delivery: z.enum(["file", "url"]).default("file"),
    external_url: HttpUrl.nullable().default(null),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
    featured: z.boolean().default(false),
    sort_order: z.number().int().min(-10000).max(10000).default(0),
  })
  .strict()
  .refine((r) => r.delivery !== "url" || !!r.external_url, { message: "A link resource needs a URL", path: ["external_url"] })

export type ResourceInput = z.infer<typeof ResourceInput>

/** What stops a published resource from being delivered. Empty when it is ready. */
export function resourceIssues(r: Pick<Resource, "delivery" | "external_url">, hasFile: boolean): string[] {
  if (r.delivery === "file" && !hasFile) return ["Upload the file people will download."]
  if (r.delivery === "url" && !r.external_url) return ["Add the link people receive."]
  return []
}

/** The public view: never the external URL of a gated resource, never file internals. */
export function publicResource(r: Resource) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    category: r.category,
    tags: r.tags,
    thumbnail_url: r.thumbnail_url,
    access: r.access,
    delivery: r.delivery,
    featured: r.featured,
    file_type: r.file ? r.file.content_type : null,
    file_size: r.file ? r.file.size_bytes : null,
    downloads: r.download_count,
  }
}
export type PublicResource = ReturnType<typeof publicResource>

const SELECT = `
  SELECT r.*, f.file_name, f.size_bytes, f.content_type, f.uploaded_at
  FROM resources r LEFT JOIN resource_files f ON f.resource_id = r.id`

function normalize(row: any): Resource {
  const { file_name, size_bytes, content_type, uploaded_at, ...rest } = row
  return { ...rest, tags: rest.tags ?? [], file: file_name ? { file_name, size_bytes, content_type, uploaded_at } : null }
}

export async function listResources(opts: { status?: ResourceStatus | "all"; q?: string; category?: string } = {}): Promise<Resource[]> {
  const status = opts.status && opts.status !== "all" ? opts.status : null
  const q = opts.q?.trim() ? `%${opts.q.trim().toLowerCase()}%` : null
  const category = opts.category?.trim() || null
  const rows = await sql.query(
    `${SELECT}
     WHERE ($1::text IS NULL OR r.status = $1)
       AND ($2::text IS NULL OR lower(r.title) LIKE $2 OR lower(r.summary) LIKE $2 OR EXISTS (SELECT 1 FROM unnest(r.tags) t WHERE t LIKE $2))
       AND ($3::text IS NULL OR r.category = $3)
     ORDER BY r.featured DESC, r.sort_order, r.created_at DESC`,
    [status, q, category],
  )
  return rows.map(normalize)
}

/** Published resources that can actually be delivered. */
export async function listLibrary(opts: { q?: string; category?: string } = {}): Promise<Resource[]> {
  return (await listResources({ ...opts, status: "published" })).filter((r) => resourceIssues(r, !!r.file).length === 0)
}

export async function listCategories(): Promise<string[]> {
  const rows = await sql`SELECT DISTINCT category FROM resources WHERE status = 'published' AND category <> '' ORDER BY category`
  return rows.map((r: any) => r.category)
}

export async function getResource(idOrSlug: string): Promise<Resource | null> {
  const isId = /^[0-9a-f-]{36}$/i.test(idOrSlug)
  const rows = await sql.query(`${SELECT} WHERE ${isId ? "r.id = $1::uuid" : "r.slug = $1"}`, [idOrSlug])
  return rows[0] ? normalize(rows[0]) : null
}

export async function createResource(input: ResourceInput): Promise<Resource> {
  try {
    const rows = await sql`
      INSERT INTO resources (slug, title, summary, description, category, tags, thumbnail_url, access, delivery,
        external_url, status, featured, sort_order)
      VALUES (${input.slug}, ${input.title}, ${input.summary}, ${input.description}, ${input.category}, ${input.tags},
        ${input.thumbnail_url}, ${input.access}, ${input.delivery}, ${input.external_url}, ${input.status},
        ${input.featured}, ${input.sort_order})
      RETURNING id`
    return (await getResource(rows[0].id))!
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlugTakenError("resource")
    throw err
  }
}

export async function updateResource(id: string, input: ResourceInput): Promise<Resource | null> {
  try {
    const rows = await sql`
      UPDATE resources SET slug = ${input.slug}, title = ${input.title}, summary = ${input.summary},
        description = ${input.description}, category = ${input.category}, tags = ${input.tags},
        thumbnail_url = ${input.thumbnail_url}, access = ${input.access}, delivery = ${input.delivery},
        external_url = ${input.external_url}, status = ${input.status}, featured = ${input.featured},
        sort_order = ${input.sort_order}, updated_at = NOW()
      WHERE id = ${id} RETURNING id`
    return rows[0] ? getResource(id) : null
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlugTakenError("resource")
    throw err
  }
}

export async function deleteResource(id: string): Promise<boolean> {
  const rows = await sql`DELETE FROM resources WHERE id = ${id} RETURNING id`
  return rows.length > 0
}

export async function saveResourceFile(resourceId: string, file: { name: string; type: string; data: Buffer }) {
  const sha256 = crypto.createHash("sha256").update(file.data).digest("hex")
  const name = file.name.replace(/[\r\n"\\/]/g, "_").slice(0, 200) || "download"
  await sql`
    INSERT INTO resource_files (resource_id, file_name, content_type, size_bytes, sha256, data)
    VALUES (${resourceId}, ${name}, ${file.type || "application/octet-stream"}, ${file.data.length}, ${sha256}, ${file.data})
    ON CONFLICT (resource_id) DO UPDATE SET file_name = EXCLUDED.file_name, content_type = EXCLUDED.content_type,
      size_bytes = EXCLUDED.size_bytes, sha256 = EXCLUDED.sha256, data = EXCLUDED.data, uploaded_at = NOW()`
  await sql`UPDATE resources SET updated_at = NOW() WHERE id = ${resourceId}`
}

export async function removeResourceFile(resourceId: string): Promise<boolean> {
  return (await sql`DELETE FROM resource_files WHERE resource_id = ${resourceId} RETURNING resource_id`).length > 0
}

export async function readResourceFile(resourceId: string): Promise<{ file_name: string; content_type: string; data: Buffer } | null> {
  const rows = await sql`SELECT file_name, content_type, data FROM resource_files WHERE resource_id = ${resourceId}`
  return rows[0] || null
}

/** Record one delivered download. */
export async function recordDownload(resourceId: string, personId: string | null, via: "public" | "link" | "member") {
  await sql`INSERT INTO download_events (resource_id, person_id, via) VALUES (${resourceId}, ${personId}, ${via})`
  await sql`UPDATE resources SET download_count = download_count + 1 WHERE id = ${resourceId}`
}
