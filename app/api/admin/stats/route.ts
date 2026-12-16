import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-auth"
import { serverError } from "@/lib/api-response"
import { membershipMode } from "@/lib/access"
import { isMailConfigured } from "@/lib/mailer"
import { siteUrl } from "@/lib/site"
import { overview } from "@/lib/stats"
import { webhookTargets } from "@/lib/webhooks"
import { validateInt } from "@/lib/validation"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  try {
    const stats = await overview(validateInt(new URL(request.url).searchParams.get("days"), 30, 1, 365))
    const setup = {
      smtp: isMailConfigured(),
      public_url: /^https:\/\//.test(siteUrl()),
      webhooks: webhookTargets().length,
      cron: (process.env.CRON_SECRET || "").length >= 16,
      membership: membershipMode(),
    }
    return NextResponse.json({ ...stats, setup })
  } catch (err) {
    return serverError(err, { tag: "admin-stats" })
  }
}
