import { NextResponse } from "next/server"
import { z } from "zod"
import { TIERS } from "@/lib/access"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { parseBody } from "@/lib/http"
import { importPeople, parsePeopleCsv } from "@/lib/people"

export const dynamic = "force-dynamic"

const Body = z.object({ csv: z.string().min(1).max(5_000_000), default_tier: z.enum(TIERS).default("member") }).strict()

/** POST { csv, default_tier }: add or update people from CSV text with an `email` column (optional name, tier, consent). */
export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = await parseBody(request, Body)
  if ("error" in body) return body.error
  const { rows, skipped } = parsePeopleCsv(body.data.csv)
  if (rows.length === 0) return NextResponse.json({ error: "No valid rows. The first line must be a header with an `email` column.", skipped }, { status: 400 })
  if (rows.length > 20_000) return NextResponse.json({ error: "Import at most 20,000 people at a time." }, { status: 413 })
  try {
    return NextResponse.json({ ...(await importPeople(rows, body.data.default_tier)), skipped })
  } catch (err) {
    return serverError(err, { tag: "admin-import" })
  }
}
