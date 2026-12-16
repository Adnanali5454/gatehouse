import Link from "next/link"
import { Download, Lock, ShieldOff, Sparkles } from "lucide-react"

import { RequestForm } from "@/components/site/request-form"
import { Button } from "@/components/ui/button"
import type { Decision } from "@/lib/access"

/** What a visitor sees next to an item: a download button, the email form, a sign-in prompt or an upgrade note. */
export function AccessPanel({ decision, kind, slug, downloadHref, next }: { decision: Decision; kind: "resource" | "kit"; slug: string; downloadHref?: string; next: string }) {
  switch (decision.kind) {
    case "download":
      return downloadHref ? (
        <Button asChild size="lg" className="w-full"><a href={downloadHref}><Download /> Download</a></Button>
      ) : null
    case "ask_email":
      return (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">Free. Tell us where to send it and we will email you a private download link.</p>
          <RequestForm kind={kind} slug={slug} consentLabel={process.env.NEXT_PUBLIC_CONSENT_LABEL} />
        </div>
      )
    case "sign_in":
      return (
        <div className="grid gap-3 text-sm">
          <p className="flex items-center gap-2 text-muted-foreground"><Lock className="size-4" /> {decision.tier === "vip" ? "For VIP members." : "For members."} Sign in with your email to download.</p>
          <Button asChild size="lg" className="w-full"><Link href={`/portal/login?next=${encodeURIComponent(next)}`}>Sign in</Link></Button>
        </div>
      )
    case "upgrade":
      return (
        <p className="flex items-start gap-2 rounded-lg border bg-amber-50 p-4 text-sm text-amber-800">
          <Sparkles className="mt-0.5 size-4 shrink-0" /> This one is for VIP members. Reply to any of our emails if you would like to upgrade.
        </p>
      )
    case "blocked":
      return (
        <p className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground"><ShieldOff className="size-4" /> Downloads are not available for this account.</p>
      )
  }
}
