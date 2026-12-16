import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { isUuid, parseBody } from "@/lib/http"
import { deletePerson, getPerson, PersonPatch, personActivity, updatePerson } from "@/lib/people"

export const dynamic = "force-dynamic"
type Ctx = { params: Promise<{ id: string }> }
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 })

export async function GET(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const person = await getPerson(id)
  if (!person) return notFound()
  return NextResponse.json({ person, activity: await personActivity(id) })
}

export async function PATCH(request: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  const body = await parseBody(request, PersonPatch)
  if ("error" in body) return body.error
  try {
    const person = await updatePerson(id, body.data)
    return person ? NextResponse.json({ person }) : notFound()
  } catch (err) {
    return serverError(err, { tag: "admin-person" })
  }
}

/** Delete a person and everything tied to them (links, sessions). Download history keeps the counts but loses the name. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  return (await deletePerson(id)) ? NextResponse.json({ ok: true }) : notFound()
}
