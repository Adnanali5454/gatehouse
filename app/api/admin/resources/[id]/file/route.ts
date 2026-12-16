import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { isUuid } from "@/lib/http"
import { getResource, MAX_FILE_BYTES, removeResourceFile, saveResourceFile } from "@/lib/resources"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
type Ctx = { params: Promise<{ id: string }> }
const limitMb = () => Math.round(MAX_FILE_BYTES / 1048576)

/** POST multipart/form-data with a `file` field: upload or replace the resource's file. */
export async function POST(request: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id) || !(await getResource(id))) return NextResponse.json({ error: "Not found" }, { status: 404 })
  if (Number(request.headers.get("content-length") || 0) > MAX_FILE_BYTES + 1024 * 1024) {
    return NextResponse.json({ error: `Files are limited to ${limitMb()} MB.` }, { status: 413 })
  }
  try {
    const file = (await request.formData()).get("file")
    if (!(file instanceof File)) return NextResponse.json({ error: "Attach a file in the `file` field." }, { status: 400 })
    if (file.size === 0) return NextResponse.json({ error: "The file is empty." }, { status: 400 })
    if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: `Files are limited to ${limitMb()} MB.` }, { status: 413 })
    await saveResourceFile(id, { name: file.name, type: file.type, data: Buffer.from(await file.arrayBuffer()) })
    return NextResponse.json({ resource: await getResource(id) })
  } catch (err) {
    return serverError(err, { tag: "admin-upload" })
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 })
  await removeResourceFile(id)
  return NextResponse.json({ resource: await getResource(id) })
}
