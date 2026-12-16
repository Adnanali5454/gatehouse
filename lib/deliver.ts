import { NextResponse } from "next/server"
import { readResourceFile, recordDownload, type Resource } from "@/lib/resources"

/** RFC 6266 filename: a plain ASCII fallback plus the UTF-8 original. */
export function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "download"
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}

/**
 * Hand a resource to the visitor: the stored file as an attachment, or a redirect to its external URL.
 * Records the download. Responses are private and never cached, because access is per person.
 */
export async function deliverResource(resource: Resource, personId: string | null, via: "public" | "link" | "member"): Promise<NextResponse> {
  if (resource.delivery === "url") {
    if (!resource.external_url) return NextResponse.json({ error: "This resource has no link yet." }, { status: 404 })
    await recordDownload(resource.id, personId, via)
    return NextResponse.redirect(resource.external_url, { status: 303, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
  }
  const file = await readResourceFile(resource.id)
  if (!file) return NextResponse.json({ error: "This resource has no file yet." }, { status: 404 })
  await recordDownload(resource.id, personId, via)
  return new NextResponse(new Uint8Array(file.data), {
    status: 200,
    headers: {
      "Content-Type": file.content_type || "application/octet-stream",
      "Content-Length": String(file.data.length),
      "Content-Disposition": contentDisposition(file.file_name),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  })
}
