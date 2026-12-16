import { NextResponse } from "next/server"
import { z } from "zod"
import { serverError } from "@/lib/api-response"
import { parseBody } from "@/lib/http"
import { completeSignIn, MEMBER_COOKIE, memberCookieOptions } from "@/lib/members"
import { getClientIp, rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const Body = z.object({ token: z.string().max(100) })

export async function POST(request: Request) {
  if (!(await rateLimit(`verify:${getClientIp(request)}`, 20, 15 * 60 * 1000)).success) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 })
  }
  const body = await parseBody(request, Body)
  if ("error" in body) return body.error
  try {
    const result = await completeSignIn(body.data.token)
    if (!result) return NextResponse.json({ error: "This sign-in link is invalid, used or expired. Ask for a new one." }, { status: 400 })
    const res = NextResponse.json({ ok: true, tier: result.person.tier })
    res.cookies.set(MEMBER_COOKIE, result.sessionToken, memberCookieOptions)
    return res
  } catch (err) {
    return serverError(err, { tag: "verify" })
  }
}
