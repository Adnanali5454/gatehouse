import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { SlugTakenError } from "@/lib/fields"
import { isUuid, parseBody } from "@/lib/http"
import { deleteResource, getResource, ResourceInput, resourceIssues, updateResource } from "@/lib/resources"

export const dynamic = "force-dynamic"
type Ctx = { params: Promise<{ id: string }> }
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 })

export async function GET(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const resource = await getResource(id)
  if (!resource) return notFound()
  return NextResponse.json({ resource, issues: resourceIssues(resource, !!resource.file) })
}

export async function PUT(request: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const body = await parseBody(request, ResourceInput)
  if ("error" in body) return body.error
  try {
    const resource = await updateResource(id, body.data)
    if (!resource) return notFound()
    return NextResponse.json({ resource, issues: resourceIssues(resource, !!resource.file) })
  } catch (err) {
    if (err instanceof SlugTakenError) return NextResponse.json({ error: err.message }, { status: 409 })
    return serverError(err, { tag: "admin-resource" })
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  try {
    return (await deleteResource(id)) ? NextResponse.json({ ok: true }) : notFound()
  } catch (err) {
    return serverError(err, { tag: "admin-resource" })
  }
}
