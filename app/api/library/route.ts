import { NextResponse } from "next/server"
import { serverError } from "@/lib/api-response"
import { listKits } from "@/lib/kits"
import { listLibrary, publicResource } from "@/lib/resources"
import { siteUrl } from "@/lib/site"

export const dynamic = "force-dynamic"

/**
 * Public catalogue as JSON, for showing the library on another site. Lists titles, summaries and
 * access levels only: never files, external URLs or anything about people. CORS is open because
 * the data is public.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  try {
    const resources = (await listLibrary({ q: url.searchParams.get("q") || undefined, category: url.searchParams.get("category") || undefined })).map(
      (r) => ({ ...publicResource(r), url: `${siteUrl()}/library/${r.slug}` }),
    )
    const kits = (await listKits({ status: "published" }))
      .filter((k) => k.resource_ids.length > 0)
      .map((k) => ({ slug: k.slug, title: k.title, summary: k.summary, thumbnail_url: k.thumbnail_url, access: k.access, items: k.resource_ids.length, url: `${siteUrl()}/kits/${k.slug}` }))
    return NextResponse.json({ resources, kits }, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" } })
  } catch (err) {
    return serverError(err, { tag: "library" })
  }
}
