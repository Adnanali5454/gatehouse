import { NextResponse } from "next/server"
import { cronAuthorized } from "@/lib/cron-auth"
import { purgeExpired } from "@/lib/members"

export const dynamic = "force-dynamic"

/** Delete expired sign-in links, sessions and old access links. Call daily with Authorization: Bearer $CRON_SECRET. */
async function handle(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json({ ok: true, deleted: await purgeExpired() })
}
export const GET = handle
export const POST = handle
