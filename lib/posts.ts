import { z } from "zod"
import { canRead, type Tier } from "@/lib/access"
import { sql } from "@/lib/db"
import { isUniqueViolation, Slug, SlugTakenError } from "@/lib/fields"

/** Members-only posts: updates, notes and announcements shown in the portal. */

export interface Post {
  id: string
  slug: string
  title: string
  summary: string
  body: string
  access: "member" | "vip"
  status: "draft" | "published"
  pinned: boolean
  published_at: string | null
  created_at: string
  updated_at: string
}

export const PostInput = z
  .object({
    title: z.string().trim().min(1).max(200),
    slug: Slug,
    summary: z.string().trim().max(1000).default(""),
    body: z.string().max(100_000).default(""),
    access: z.enum(["member", "vip"]).default("member"),
    status: z.enum(["draft", "published"]).default("draft"),
    pinned: z.boolean().default(false),
  })
  .strict()
export type PostInput = z.infer<typeof PostInput>

export async function listPosts(): Promise<Post[]> {
  return sql`SELECT * FROM posts ORDER BY pinned DESC, COALESCE(published_at, created_at) DESC`
}

/** Published posts this tier may read, pinned first, newest first. */
export async function postsFor(tier: Tier | null, limit = 50): Promise<Post[]> {
  if (!tier) return []
  const rows: Post[] = await sql`SELECT * FROM posts WHERE status = 'published' ORDER BY pinned DESC, published_at DESC LIMIT ${limit}`
  return rows.filter((p) => canRead(p.access, tier))
}

export async function getPost(idOrSlug: string): Promise<Post | null> {
  const isId = /^[0-9a-f-]{36}$/i.test(idOrSlug)
  const rows = await sql.query(`SELECT * FROM posts WHERE ${isId ? "id = $1::uuid" : "slug = $1"}`, [idOrSlug])
  return rows[0] || null
}

export async function createPost(input: PostInput): Promise<Post> {
  try {
    const rows = await sql`
      INSERT INTO posts (slug, title, summary, body, access, status, pinned, published_at)
      VALUES (${input.slug}, ${input.title}, ${input.summary}, ${input.body}, ${input.access}, ${input.status}, ${input.pinned},
        CASE WHEN ${input.status} = 'published' THEN NOW() ELSE NULL END)
      RETURNING *`
    return rows[0]
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlugTakenError("post")
    throw err
  }
}

/** published_at is set the first time a post is published and kept after that, so edits do not bump it. */
export async function updatePost(id: string, input: PostInput): Promise<Post | null> {
  try {
    const rows = await sql`
      UPDATE posts SET slug = ${input.slug}, title = ${input.title}, summary = ${input.summary}, body = ${input.body},
        access = ${input.access}, status = ${input.status}, pinned = ${input.pinned}, updated_at = NOW(),
        published_at = CASE WHEN ${input.status} = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END
      WHERE id = ${id} RETURNING *`
    return rows[0] || null
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlugTakenError("post")
    throw err
  }
}

export async function deletePost(id: string): Promise<boolean> {
  const rows = await sql`DELETE FROM posts WHERE id = ${id} RETURNING id`
  return rows.length > 0
}
