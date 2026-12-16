import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { SlugTakenError } from "@/lib/fields"
import { isUuid, parseBody } from "@/lib/http"
import { deleteKit, getKit, KitInput, updateKit } from "@/lib/kits"

export const dynamic = "force-dynamic"
type Ctx = { params: Promise<{ id: string }> }
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 })

export async function GET(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const kit = await getKit(id)
  return kit ? NextResponse.json({ kit }) : notFound()
}

export async function PUT(request: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const body = await parseBody(request, KitInput)
  if ("error" in body) return body.error
  try {
    const kit = await updateKit(id, body.data)
    return kit ? NextResponse.json({ kit }) : notFound()
  } catch (err) {
    if (err instanceof SlugTakenError) return NextResponse.json({ error: err.message }, { status: 409 })
    if ((err as { code?: string })?.code === "23503") return NextResponse.json({ error: "One of the chosen resources no longer exists." }, { status: 400 })
    return serverError(err, { tag: "admin-kit" })
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  return (await deleteKit(id)) ? NextResponse.json({ ok: true }) : notFound()
}
