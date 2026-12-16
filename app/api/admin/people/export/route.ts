import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { csvCell, listPeople } from "@/lib/people"

export const dynamic = "force-dynamic"

const COLUMNS = ["email", "name", "tier", "blocked", "marketing_consent", "source", "request_count", "created_at", "last_request_at", "last_sign_in_at"] as const

/** GET ?tier=&q=&consent=1: everyone matching, as CSV. consent=1 keeps only people who agreed to marketing. */
export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const url = new URL(request.url)
  try {
    const { people } = await listPeople({ tier: url.searchParams.get("tier") || undefined, q: url.searchParams.get("q") || undefined, limit: 5000 })
    const rows = url.searchParams.get("consent") === "1" ? people.filter((p) => p.marketing_consent) : people
    const csv = [COLUMNS.join(","), ...rows.map((p) => COLUMNS.map((c) => csvCell(p[c])).join(","))].join("\r\n") + "\r\n"
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="people-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (err) {
    return serverError(err, { tag: "admin-export" })
  }
}
