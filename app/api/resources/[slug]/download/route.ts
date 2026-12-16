import { NextResponse } from "next/server"
import { decide } from "@/lib/access"
import { serverError } from "@/lib/api-response"
import { deliverResource } from "@/lib/deliver"
import { currentMember, viewerOf } from "@/lib/members"
import { getResource, resourceIssues } from "@/lib/resources"
import { siteUrl } from "@/lib/site"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
type Ctx = { params: Promise<{ slug: string }> }

/**
 * Direct download for public resources, and for member and VIP resources when the visitor is signed
 * in with a high enough tier. Anyone else is sent back to the resource page, which explains what to do.
 */
export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params
  try {
    const resource = await getResource(slug)
    if (!resource || resource.status !== "published" || resourceIssues(resource, !!resource.file).length) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    const member = resource.access === "public" ? null : await currentMember()
    const decision = decide(resource.access, viewerOf(member))
    if (decision.kind !== "download") {
      return NextResponse.redirect(`${siteUrl()}/library/${encodeURIComponent(resource.slug)}`, { status: 303 })
    }
    return deliverResource(resource, member?.id ?? null, resource.access === "public" ? "public" : "member")
  } catch (err) {
    return serverError(err, { tag: "download" })
  }
}
