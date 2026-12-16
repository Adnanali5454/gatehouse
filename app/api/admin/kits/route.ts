import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { SlugTakenError } from "@/lib/fields"
import { parseBody } from "@/lib/http"
import { createKit, KitInput, listKits } from "@/lib/kits"

export const dynamic = "force-dynamic"
const isMissingResource = (err: unknown) => (err as { code?: string })?.code === "23503"

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  try {
    return NextResponse.json({ kits: await listKits({ status: "all" }) })
  } catch (err) {
    return serverError(err, { tag: "admin-kits" })
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = await parseBody(request, KitInput)
  if ("error" in body) return body.error
  try {
    return NextResponse.json({ kit: await createKit(body.data) }, { status: 201 })
  } catch (err) {
    if (err instanceof SlugTakenError) return NextResponse.json({ error: err.message }, { status: 409 })
    if (isMissingResource(err)) return NextResponse.json({ error: "One of the chosen resources no longer exists." }, { status: 400 })
    return serverError(err, { tag: "admin-kits" })
  }
}
