import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Download, FileText } from "lucide-react"

import { AccessPanel } from "@/components/site/access-panel"
import { AccessTag } from "@/components/site/resource-card"
import { decide } from "@/lib/access"
import { getKit, kitResources } from "@/lib/kits"
import { currentMember, viewerOf } from "@/lib/members"

export const dynamic = "force-dynamic"
type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const kit = await getKit((await params).slug)
  return kit && kit.status === "published" ? { title: kit.title, description: kit.summary || undefined } : { title: "Not found" }
}

export default async function KitPage({ params }: Props) {
  const { slug } = await params
  const kit = await getKit(slug)
  if (!kit || kit.status !== "published") notFound()
  const items = await kitResources(kit)
  if (items.length === 0) notFound()
  const decision = decide(kit.access, viewerOf(await currentMember()))
  const open = decision.kind === "download"

  return (
    <div className="space-y-8">
      <Link href="/library" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Library</Link>
      <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><span className="uppercase tracking-wide">Kit · {items.length} items</span><AccessTag level={kit.access} /></div>
            <h1 className="text-3xl font-semibold tracking-tight">{kit.title}</h1>
            {kit.summary && <p className="text-lg text-muted-foreground">{kit.summary}</p>}
          </div>
          <ul className="divide-y rounded-xl border">
            {items.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <FileText className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="font-medium">{r.title}</p>
                    {r.summary && <p className="line-clamp-2 text-sm text-muted-foreground">{r.summary}</p>}
                  </div>
                </div>
                {open && (
                  <a href={`/api/kits/${kit.slug}/download?r=${r.id}`} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"><Download className="size-4" /> Get</a>
                )}
              </li>
            ))}
          </ul>
        </div>
        <aside className="h-fit space-y-4 rounded-xl border bg-card p-5 lg:sticky lg:top-6">
          <p className="font-semibold">{open ? "Everything in this kit is yours" : "Get the whole kit"}</p>
          {open ? <p className="text-sm text-muted-foreground">Download each item from the list.</p> : <AccessPanel decision={decision} kind="kit" slug={kit.slug} next={`/kits/${kit.slug}`} />}
        </aside>
      </div>
    </div>
  )
}
