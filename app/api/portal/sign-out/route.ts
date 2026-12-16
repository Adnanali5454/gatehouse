import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { endSession, MEMBER_COOKIE, memberCookieOptions } from "@/lib/members"

export const dynamic = "force-dynamic"

export async function POST() {
  const jar = await cookies()
  await endSession(jar.get(MEMBER_COOKIE)?.value)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(MEMBER_COOKIE, "", { ...memberCookieOptions, maxAge: 0 })
  return res
}
