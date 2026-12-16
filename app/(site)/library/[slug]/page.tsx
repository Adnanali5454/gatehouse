import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { AccessPanel } from "@/components/site/access-panel"
import { AccessTag } from "@/components/site/resource-card"
import { RichText } from "@/components/site/rich-text"
import { decide } from "@/lib/access"
import { currentMember, viewerOf } from "@/lib/members"
import { getResource, resourceIssues, type Resource } from "@/lib/resources"

export const dynamic = "force-dynamic"
type Props = { params: Promise<{ slug: string }> }

async function load(slug: string): Promise<Resource | null> {
  const r = await getResource(slug)
  return r && r.status === "published" && resourceIssues(r, !!r.file).length === 0 ? r : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load((await params).slug)
  return r ? { title: r.title, description: r.summary || undefined, openGraph: r.thumbnail_url ? { images: [r.thumbnail_url] } : undefined } : { title: "Not found" }
}

function fileLabel(r: Resource): string | null {
  if (r.delivery === "url") return "Online resource"
  if (!r.file) return null
  const ext = r.file.file_name.includes(".") ? r.file.file_name.split(".").pop()!.toUpperCase() : "File"
  const size = r.file.size_bytes < 1048576 ? `${Math.max(1, Math.round(r.file.size_bytes / 1024))} KB` : `${(r.file.size_bytes / 1048576).toFixed(1)} MB`
  return `${ext} · ${size}`
}

export default async function ResourcePage({ params }: Props) {
  const { slug } = await params
  const resource = await load(slug)
  if (!resource) notFound()
  const member = await currentMember()
  const decision = decide(resource.access, viewerOf(member))
  const label = fileLabel(resource)

  return (
    <div className="space-y-8">
      <Link href="/library" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Library</Link>
      <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
        <article className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {resource.category && <span className="uppercase tracking-wide">{resource.category}</span>}
              <AccessTag level={resource.access} />
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">{resource.title}</h1>
            {resource.summary && <p className="text-lg text-muted-foreground">{resource.summary}</p>}
          </div>
          {resource.thumbnail_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resource.thumbnail_url} alt="" className="aspect-[16/9] w-full rounded-xl border object-cover" />
          )}
          {resource.description && <RichText text={resource.description} />}
          {resource.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">{resource.tags.map((t) => <span key={t} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">#{t}</span>)}</div>
          )}
        </article>
        <aside className="h-fit space-y-4 rounded-xl border bg-card p-5 lg:sticky lg:top-6">
          <div>
            <p className="font-semibold">{decision.kind === "download" ? "Ready to download" : "Get this resource"}</p>
            {label && <p className="text-sm text-muted-foreground">{label}</p>}
          </div>
          <AccessPanel decision={decision} kind="resource" slug={resource.slug} downloadHref={`/api/resources/${resource.slug}/download`} next={`/library/${resource.slug}`} />
        </aside>
      </div>
    </div>
  )
}
