import type { Metadata } from "next"
import Link from "next/link"
import { Search } from "lucide-react"

import { ItemCard } from "@/components/site/resource-card"
import { Input } from "@/components/ui/input"
import { listKits } from "@/lib/kits"
import { listCategories, listLibrary } from "@/lib/resources"
import { siteName } from "@/lib/site"
import { cn } from "@/lib/utils"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Library" }

export default async function Library({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = "", category = "" } = await searchParams
  const [resources, categories, kits] = await Promise.all([
    listLibrary({ q: q || undefined, category: category || undefined }),
    listCategories(),
    q || category ? Promise.resolve([]) : listKits({ status: "published" }),
  ])
  const liveKits = kits.filter((k) => k.resource_ids.length > 0)
  const featured = !q && !category ? resources.filter((r) => r.featured) : []
  const rest = featured.length ? resources.filter((r) => !r.featured) : resources
  const chip = (value: string, label: string) => (
    <Link
      key={value || "all"}
      href={value ? `/library?category=${encodeURIComponent(value)}` : "/library"}
      className={cn("rounded-full border px-3 py-1 text-sm transition-colors", category === value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
    >
      {label}
    </Link>
  )

  return (
    <div className="space-y-10">
      <section className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{process.env.NEXT_PUBLIC_LIBRARY_TITLE || `The ${siteName()} library`}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{process.env.NEXT_PUBLIC_LIBRARY_INTRO || "Guides, templates and tools you can download today. Some are free, some are for members."}</p>
      </section>

      <form className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between" action="/library">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search the library" className="pl-9" aria-label="Search the library" />
          {category && <input type="hidden" name="category" value={category} />}
        </div>
        {categories.length > 0 && <div className="flex flex-wrap gap-2">{chip("", "All")}{categories.map((c) => chip(c, c))}</div>}
      </form>

      {liveKits.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Kits</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {liveKits.map((k) => (
              <ItemCard key={k.id} href={`/kits/${k.slug}`} title={k.title} summary={k.summary} thumbnail={k.thumbnail_url} access={k.access} eyebrow={`${k.resource_ids.length} items`} kit />
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Featured</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((r) => <ItemCard key={r.id} href={`/library/${r.slug}`} title={r.title} summary={r.summary} thumbnail={r.thumbnail_url} access={r.access} eyebrow={r.category} />)}
          </div>
        </section>
      )}

      <section className="space-y-4">
        {(featured.length > 0 || liveKits.length > 0) && <h2 className="text-lg font-semibold">All resources</h2>}
        {rest.length === 0 && featured.length === 0 ? (
          <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
            {q || category ? "Nothing matches that search yet." : "The library is empty for now. Check back soon."}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((r) => <ItemCard key={r.id} href={`/library/${r.slug}`} title={r.title} summary={r.summary} thumbnail={r.thumbnail_url} access={r.access} eyebrow={r.category} />)}
          </div>
        )}
      </section>
    </div>
  )
}
