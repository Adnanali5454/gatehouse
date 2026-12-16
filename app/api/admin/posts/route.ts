import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { SlugTakenError } from "@/lib/fields"
import { parseBody } from "@/lib/http"
import { createPost, listPosts, PostInput } from "@/lib/posts"

export const dynamic = "force-dynamic"

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  try {
    return NextResponse.json({ posts: await listPosts() })
  } catch (err) {
    return serverError(err, { tag: "admin-posts" })
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = await parseBody(request, PostInput)
  if ("error" in body) return body.error
  try {
    return NextResponse.json({ post: await createPost(body.data) }, { status: 201 })
  } catch (err) {
    if (err instanceof SlugTakenError) return NextResponse.json({ error: err.message }, { status: 409 })
    return serverError(err, { tag: "admin-posts" })
  }
}
