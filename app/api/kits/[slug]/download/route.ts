import { NextResponse } from "next/server"
import { decide } from "@/lib/access"
import { serverError } from "@/lib/api-response"
import { deliverResource } from "@/lib/deliver"
import { isUuid } from "@/lib/http"
import { getKit, kitResources } from "@/lib/kits"
import { currentMember, viewerOf } from "@/lib/members"
import { siteUrl } from "@/lib/site"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
type Ctx = { params: Promise<{ slug: string }> }

/** GET ?r=<resource id>: one file from a public kit, or a member kit for a signed-in member. The kit's access level applies. */
export async function GET(request: Request, { params }: Ctx) {
  const { slug } = await params
  const resourceId = new URL(request.url).searchParams.get("r") || ""
  if (!isUuid(resourceId)) return NextResponse.json({ error: "Not found" }, { status: 404 })
  try {
    const kit = await getKit(slug)
    if (!kit || kit.status !== "published") return NextResponse.json({ error: "Not found" }, { status: 404 })
    const member = kit.access === "public" ? null : await currentMember()
    if (decide(kit.access, viewerOf(member)).kind !== "download") {
      return NextResponse.redirect(`${siteUrl()}/kits/${encodeURIComponent(kit.slug)}`, { status: 303 })
    }
    const resource = (await kitResources(kit)).find((r) => r.id === resourceId)
    if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return deliverResource(resource, member?.id ?? null, kit.access === "public" ? "public" : "member")
  } catch (err) {
    return serverError(err, { tag: "kit-download" })
  }
}
