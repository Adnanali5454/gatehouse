import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { SlugTakenError } from "@/lib/fields"
import { parseBody } from "@/lib/http"
import { createResource, listResources, ResourceInput, type ResourceStatus } from "@/lib/resources"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const url = new URL(request.url)
  try {
    const resources = await listResources({
      status: (url.searchParams.get("status") as ResourceStatus | "all") || "all",
      q: url.searchParams.get("q") || undefined,
      category: url.searchParams.get("category") || undefined,
    })
    return NextResponse.json({ resources })
  } catch (err) {
    return serverError(err, { tag: "admin-resources" })
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = await parseBody(request, ResourceInput)
  if ("error" in body) return body.error
  try {
    return NextResponse.json({ resource: await createResource(body.data) }, { status: 201 })
  } catch (err) {
    if (err instanceof SlugTakenError) return NextResponse.json({ error: err.message }, { status: 409 })
    return serverError(err, { tag: "admin-resources" })
  }
}
