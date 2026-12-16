import { NextResponse } from "next/server"
import { z } from "zod"
import { serverError } from "@/lib/api-response"
import { Email, parseBody } from "@/lib/http"
import { startSignIn } from "@/lib/members"
import { normalizeEmail } from "@/lib/people"
import { getClientIp, rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const Body = z.object({ email: Email, website: z.string().max(500).optional() })
const ANSWER = { ok: true, message: "If that address can sign in, a link is on its way. It works once, for 15 minutes." }

export async function POST(request: Request) {
  if (!(await rateLimit(`signin:ip:${getClientIp(request)}`, 10, 15 * 60 * 1000)).success) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 })
  }
  const body = await parseBody(request, Body)
  if ("error" in body) return body.error
  if (body.data.website) return NextResponse.json(ANSWER)
  if (!(await rateLimit(`signin:email:${normalizeEmail(body.data.email)}`, 5, 60 * 60 * 1000)).success) return NextResponse.json(ANSWER)
  try {
    await startSignIn(body.data.email)
    return NextResponse.json(ANSWER)
  } catch (err) {
    return serverError(err, { tag: "sign-in", publicMessage: "We could not send the link. Try again in a moment." })
  }
}
