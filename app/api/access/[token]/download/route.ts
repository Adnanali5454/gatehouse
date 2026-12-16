import { NextResponse } from "next/server"
import { serverError } from "@/lib/api-response"
import { deliverResource } from "@/lib/deliver"
import { consumeGrant } from "@/lib/grants"
import { isUuid } from "@/lib/http"
import { getClientIp, rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
type Ctx = { params: Promise<{ token: string }> }

/** GET ?r=<resource id>: spend one download from an emailed link. */
export async function GET(request: Request, { params }: Ctx) {
  const { token } = await params
  const resourceId = new URL(request.url).searchParams.get("r") || ""
  if (!(await rateLimit(`access:${getClientIp(request)}`, 60, 15 * 60 * 1000)).success) {
    return NextResponse.json({ error: "Too many downloads. Try again in a few minutes." }, { status: 429 })
  }
  if (!isUuid(resourceId)) return NextResponse.json({ error: "Not found" }, { status: 404 })
  try {
    const result = await consumeGrant(token, resourceId)
    if (!result.ok) return NextResponse.json({ error: result.reason }, { status: result.status, headers: { "Cache-Control": "no-store" } })
    return deliverResource(result.resource, result.grant.person_id, "link")
  } catch (err) {
    return serverError(err, { tag: "access-download" })
  }
}
