import { NextResponse } from "next/server"
import { z } from "zod"
import { serverError } from "@/lib/api-response"
import { requestItem, type Item } from "@/lib/grants"
import { Email, parseBody } from "@/lib/http"
import { getKit } from "@/lib/kits"
import { normalizeEmail } from "@/lib/people"
import { getClientIp, rateLimit } from "@/lib/rate-limit"
import { getResource, resourceIssues } from "@/lib/resources"

export const dynamic = "force-dynamic"
type Ctx = { params: Promise<{ kind: string; slug: string }> }

const Body = z.object({
  email: Email,
  name: z.string().trim().max(200).optional().nullable(),
  consent: z.boolean().optional(),
  // Honeypot: hidden from people by CSS. Bots fill every field.
  website: z.string().max(500).optional(),
})

/** The answer is identical whether the email was new, known or blocked, so the form reveals nothing. */
const SENT = { ok: true, message: "Check your inbox. We have emailed you a private link." }

async function loadItem(kind: string, slug: string): Promise<Item | null> {
  if (kind === "resource") {
    const resource = await getResource(slug)
    if (!resource || resource.status !== "published" || resourceIssues(resource, !!resource.file).length) return null
    return { kind, resource }
  }
  if (kind === "kit") {
    const kit = await getKit(slug)
    if (!kit || kit.status !== "published" || kit.resource_ids.length === 0) return null
    return { kind, kit }
  }
  return null
}

export async function POST(request: Request, { params }: Ctx) {
  const { kind, slug } = await params
  const ip = getClientIp(request)
  if (!(await rateLimit(`request:ip:${ip}`, 20, 15 * 60 * 1000)).success) {
    return NextResponse.json({ error: "Too many requests. Try again in a few minutes." }, { status: 429 })
  }
  const body = await parseBody(request, Body)
  if ("error" in body) return body.error
  if (body.data.website) return NextResponse.json(SENT)

  try {
    const item = await loadItem(kind, slug)
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const access = item.kind === "resource" ? item.resource.access : item.kit.access
    if (access !== "email") return NextResponse.json({ error: "This item is not delivered by email.", access }, { status: 400 })

    // Per address as well as per IP, so nobody can flood one inbox from many machines.
    if (!(await rateLimit(`request:email:${normalizeEmail(body.data.email)}`, 5, 60 * 60 * 1000)).success) return NextResponse.json(SENT)
    await requestItem(item, { email: body.data.email, name: body.data.name, consent: body.data.consent })
    return NextResponse.json(SENT)
  } catch (err) {
    return serverError(err, { tag: "request", publicMessage: "We could not send the link. Try again in a moment." })
  }
}
