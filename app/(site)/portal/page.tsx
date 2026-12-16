import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Pin } from "lucide-react"

import { ItemCard } from "@/components/site/resource-card"
import { SignOutButton } from "@/components/site/sign-out-button"
import { decide } from "@/lib/access"
import { listKits } from "@/lib/kits"
import { currentMember, viewerOf } from "@/lib/members"
import { personActivity } from "@/lib/people"
import { postsFor } from "@/lib/posts"
import { listLibrary } from "@/lib/resources"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Member area", robots: { index: false } }

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "")

export default async function Portal() {
  const member = await currentMember()
  if (!member) redirect("/portal/login?next=/portal")
  const viewer = viewerOf(member)
  const [posts, resources, kits, activity] = await Promise.all([postsFor(member.tier, 20), listLibrary(), listKits({ status: "published" }), personActivity(member.id)])
  const membersOnly = resources.filter((r) => (r.access === "member" || r.access === "vip") && decide(r.access, viewer).kind === "download")
  const memberKits = kits.filter((k) => (k.access === "member" || k.access === "vip") && k.resource_ids.length > 0 && decide(k.access, viewer).kind === "download")

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-wide text-muted-foreground">{member.tier === "vip" ? "VIP member" : "Member"}</p>
          <h1 className="text-3xl font-semibold tracking-tight">Welcome back{member.name ? `, ${member.name}` : ""}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Signed in as {member.email}</p>
        </div>
        <SignOutButton />
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Latest updates</h2>
        {posts.length === 0 ? (
          <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No updates yet.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {posts.map((p) => (
              <li key={p.id}>
                <Link href={`/portal/posts/${p.slug}`} className="block p-4 hover:bg-muted/50">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {p.pinned && <span className="inline-flex items-center gap-1 font-medium text-primary"><Pin className="size-3" /> Pinned</span>}
                    <span>{when(p.published_at)}</span>
                    {p.access === "vip" && <span className="rounded-full bg-amber-50 px-2 text-amber-700">VIP</span>}
                  </div>
                  <p className="mt-1 font-medium">{p.title}</p>
                  {p.summary && <p className="line-clamp-2 text-sm text-muted-foreground">{p.summary}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(membersOnly.length > 0 || memberKits.length > 0) && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Members-only downloads</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {memberKits.map((k) => <ItemCard key={k.id} href={`/kits/${k.slug}`} title={k.title} summary={k.summary} thumbnail={k.thumbnail_url} access={k.access} eyebrow={`Kit · ${k.resource_ids.length} items`} kit />)}
            {membersOnly.map((r) => <ItemCard key={r.id} href={`/library/${r.slug}`} title={r.title} summary={r.summary} thumbnail={r.thumbnail_url} access={r.access} eyebrow={r.category} />)}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Your downloads</h2>
        {activity.downloads.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing yet. <Link href="/library" className="text-primary hover:underline">Browse the library</Link>.</p>
        ) : (
          <ul className="divide-y rounded-xl border text-sm">
            {activity.downloads.slice(0, 15).map((d: any, i: number) => (
              <li key={i} className="flex items-center justify-between gap-4 p-3">
                {d.slug ? <Link href={`/library/${d.slug}`} className="font-medium hover:text-primary">{d.title}</Link> : <span className="text-muted-foreground">Removed resource</span>}
                <span className="shrink-0 text-muted-foreground">{when(d.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
