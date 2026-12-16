import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { downloadLog } from "@/lib/stats"
import { validateInt } from "@/lib/validation"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const url = new URL(request.url)
  try {
    return NextResponse.json(
      await downloadLog({
        via: url.searchParams.get("via") || undefined,
        limit: validateInt(url.searchParams.get("limit"), 50, 1, 200),
        offset: validateInt(url.searchParams.get("offset"), 0, 0, 1_000_000),
      }),
    )
  } catch (err) {
    return serverError(err, { tag: "admin-downloads" })
  }
}
