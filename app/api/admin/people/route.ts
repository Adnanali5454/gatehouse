import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { parseBody } from "@/lib/http"
import { findPerson, listPeople, PersonCreate, upsertPerson } from "@/lib/people"
import { validateInt } from "@/lib/validation"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const url = new URL(request.url)
  try {
    return NextResponse.json(
      await listPeople({
        tier: url.searchParams.get("tier") || undefined,
        q: url.searchParams.get("q") || undefined,
        limit: validateInt(url.searchParams.get("limit"), 50, 1, 200),
        offset: validateInt(url.searchParams.get("offset"), 0, 0, 1_000_000),
      }),
    )
  } catch (err) {
    return serverError(err, { tag: "admin-people" })
  }
}

/** Add a person by hand, usually to invite a member. Fails if the email is already known. */
export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = await parseBody(request, PersonCreate)
  if ("error" in body) return body.error
  try {
    if (await findPerson(body.data.email)) return NextResponse.json({ error: "Someone with that email already exists." }, { status: 409 })
    const { person } = await upsertPerson({ email: body.data.email, name: body.data.name, consent: body.data.marketing_consent, tier: body.data.tier, source: "admin" })
    return NextResponse.json({ person }, { status: 201 })
  } catch (err) {
    return serverError(err, { tag: "admin-people" })
  }
}
