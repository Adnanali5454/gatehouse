import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { SlugTakenError } from "@/lib/fields"
import { isUuid, parseBody } from "@/lib/http"
import { deletePost, getPost, PostInput, updatePost } from "@/lib/posts"

export const dynamic = "force-dynamic"
type Ctx = { params: Promise<{ id: string }> }
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 })

export async function GET(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const post = await getPost(id)
  return post ? NextResponse.json({ post }) : notFound()
}

export async function PUT(request: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const body = await parseBody(request, PostInput)
  if ("error" in body) return body.error
  try {
    const post = await updatePost(id, body.data)
    return post ? NextResponse.json({ post }) : notFound()
  } catch (err) {
    if (err instanceof SlugTakenError) return NextResponse.json({ error: err.message }, { status: 409 })
    return serverError(err, { tag: "admin-post" })
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  return (await deletePost(id)) ? NextResponse.json({ ok: true }) : notFound()
}
