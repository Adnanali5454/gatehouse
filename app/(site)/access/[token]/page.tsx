import type { Metadata } from "next"
import Link from "next/link"
import { Clock, Download, FileText } from "lucide-react"

import { grantState } from "@/lib/access"
import { findGrant, grantItems } from "@/lib/grants"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Your download", robots: { index: false, follow: false }, referrer: "no-referrer" }

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-lg space-y-3 rounded-xl border p-8 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      <Link href="/library" className="inline-block text-sm font-medium text-primary hover:underline">Back to the library</Link>
    </div>
  )
}

/** The page an emailed link opens. Viewing it is free; each download spends one use. */
export default async function AccessPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const grant = await findGrant(token)
  if (!grant) return <Notice title="Link not found" body="This link is not valid. Check that you copied the whole address, or request the resource again." />
  const state = grantState(grant)
  if (!state.ok) return <Notice title={state.status === 410 ? "This link has expired" : "This link is used up"} body={state.reason} />
  const items = await grantItems(grant)
  if (!items || items.resources.length === 0) return <Notice title="No longer available" body="What this link pointed to has been removed from the library." />

  const left = grant.max_uses - grant.uses
  const expires = new Date(grant.expires_at)
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <p className="text-sm uppercase tracking-wide text-muted-foreground">{items.kind === "kit" ? "Your kit" : "Your download"}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{items.title}</h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="size-4" /> {left} download{left === 1 ? "" : "s"} left · works until {expires.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        </p>
      </div>
      <ul className="divide-y rounded-xl border">
        {items.resources.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-4 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <FileText className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="font-medium">{r.title}</p>
                {r.summary && <p className="line-clamp-2 text-sm text-muted-foreground">{r.summary}</p>}
              </div>
            </div>
            <a href={`/api/access/${token}/download?r=${r.id}`} rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <Download className="size-4" /> {r.delivery === "url" ? "Open" : "Download"}
            </a>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">Keep this page private: anyone with the link can use your downloads. <Link href="/library" className="text-primary hover:underline">Browse the rest of the library</Link>.</p>
    </div>
  )
}
