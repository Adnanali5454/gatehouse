"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { ExternalLink, Loader2, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { api, fileSize } from "@/components/app/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { slugify } from "@/lib/slug"

export type AdminResource = {
  id: string; slug: string; title: string; summary: string; description: string; category: string; tags: string[]
  thumbnail_url: string | null; access: "public" | "email" | "member" | "vip"; delivery: "file" | "url"; external_url: string | null
  status: "draft" | "published" | "archived"; featured: boolean; sort_order: number; request_count: number; download_count: number
  file: { file_name: string; size_bytes: number; content_type: string; uploaded_at: string } | null
}

const ACCESS_HELP: Record<AdminResource["access"], string> = {
  public: "Anyone can download it straight away.",
  email: "Visitors leave their email and receive a private link. Every request becomes a lead.",
  member: "Signed-in members (and VIPs) download it directly.",
  vip: "Only VIP members can download it.",
}

export function ResourceForm({ initial }: { initial?: AdminResource }) {
  const router = useRouter()
  const [r, setR] = useState<AdminResource | undefined>(initial)
  const [form, setForm] = useState({
    title: initial?.title ?? "", slug: initial?.slug ?? "", summary: initial?.summary ?? "", description: initial?.description ?? "",
    category: initial?.category ?? "", tags: initial?.tags.join(", ") ?? "", thumbnail_url: initial?.thumbnail_url ?? "",
    access: initial?.access ?? "email", delivery: initial?.delivery ?? "file", external_url: initial?.external_url ?? "",
    status: initial?.status ?? "draft", featured: initial?.featured ?? false, sort_order: String(initial?.sort_order ?? 0),
  })
  const [slugTouched, setSlugTouched] = useState(!!initial)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [k]: value, ...(k === "title" && !slugTouched ? { slug: slugify(value) } : {}) }))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const payload = {
      ...form,
      thumbnail_url: form.thumbnail_url.trim() || null,
      external_url: form.delivery === "url" ? form.external_url.trim() || null : null,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      sort_order: Number.parseInt(form.sort_order, 10) || 0,
    }
    try {
      if (r) {
        const d = await api<{ resource: AdminResource; issues: string[] }>(`/api/admin/resources/${r.id}`, { method: "PUT", json: payload })
        setR(d.resource)
        toast.success("Saved")
        d.issues.forEach((i) => toast.warning(i))
      } else {
        const d = await api<{ resource: AdminResource }>("/api/admin/resources", { method: "POST", json: payload })
        toast.success(form.delivery === "file" ? "Created. Now upload the file." : "Created")
        router.replace(`/admin/resources/${d.resource.id}`)
      }
    } catch (err: any) { toast.error(err.message) } finally { setBusy(false) }
  }

  async function upload(file: File) {
    if (!r) return
    setUploading(true)
    const body = new FormData()
    body.set("file", file)
    try {
      const d = await api<{ resource: AdminResource }>(`/api/admin/resources/${r.id}/file`, { method: "POST", body })
      setR(d.resource)
      toast.success("File uploaded")
    } catch (err: any) { toast.error(err.message) } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  async function removeFile() {
    if (!r || !confirm("Remove the file? People will not be able to download this resource until you upload a new one.")) return
    try { const d = await api<{ resource: AdminResource }>(`/api/admin/resources/${r.id}/file`, { method: "DELETE" }); setR(d.resource) } catch (err: any) { toast.error(err.message) }
  }

  async function remove() {
    if (!r || !confirm(`Delete "${r.title}"? Its file, emailed links and kit memberships go too. Download history keeps its counts.`)) return
    try { await api(`/api/admin/resources/${r.id}`, { method: "DELETE" }); toast.success("Deleted"); router.replace("/admin/resources") } catch (err: any) { toast.error(err.message) }
  }

  return (
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Details</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5"><Label htmlFor="title">Title</Label><Input id="title" required maxLength={200} value={form.title} onChange={set("title")} /></div>
            <div className="grid gap-1.5">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" required value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug")(e) }} className="font-mono" />
              <p className="text-xs text-muted-foreground">Page address: /library/{form.slug || "..."}</p>
            </div>
            <div className="grid gap-1.5"><Label htmlFor="summary">Summary</Label><Textarea id="summary" rows={2} maxLength={400} value={form.summary} onChange={set("summary")} placeholder="One or two sentences shown on cards." /></div>
            <div className="grid gap-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={10} value={form.description} onChange={set("description")} />
              <p className="text-xs text-muted-foreground">Blank lines separate paragraphs. Supports ## headings, - bullets, **bold** and [links](https://...).</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5"><Label htmlFor="category">Category</Label><Input id="category" maxLength={60} value={form.category} onChange={set("category")} placeholder="Guides" /></div>
              <div className="grid gap-1.5"><Label htmlFor="tags">Tags</Label><Input id="tags" value={form.tags} onChange={set("tags")} placeholder="pricing, templates" /></div>
            </div>
            <div className="grid gap-1.5"><Label htmlFor="thumb">Cover image URL</Label><Input id="thumb" type="url" value={form.thumbnail_url} onChange={set("thumbnail_url")} placeholder="https://..." /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">What people receive</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <Select value={form.delivery} onValueChange={(v) => setForm({ ...form, delivery: v as "file" | "url" })}>
              <SelectTrigger aria-label="Delivery"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="file">A file I upload</SelectItem><SelectItem value="url">A link (Notion, Google Drive, video...)</SelectItem></SelectContent>
            </Select>
            {form.delivery === "url" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="ext">Link</Label>
                <Input id="ext" type="url" required value={form.external_url} onChange={set("external_url")} placeholder="https://..." />
                <p className="text-xs text-muted-foreground">Never shown publicly. People are redirected to it after passing the gate.</p>
              </div>
            ) : !r ? (
              <p className="text-sm text-muted-foreground">Save the resource first, then upload its file here.</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
                {r.file ? (
                  <div className="min-w-0"><p className="truncate font-medium">{r.file.file_name}</p><p className="text-xs text-muted-foreground">{fileSize(r.file.size_bytes)} · {r.file.content_type}</p></div>
                ) : <p className="text-muted-foreground">No file yet.</p>}
                <div className="flex gap-2">
                  <input ref={fileRef} type="file" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                  <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                    {uploading ? <Loader2 className="animate-spin" /> : <Upload />} {r.file ? "Replace" : "Upload"}
                  </Button>
                  {r.file && <Button type="button" variant="ghost" size="icon" onClick={removeFile} aria-label="Remove file"><Trash2 /></Button>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardContent className="grid gap-4 p-5">
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as AdminResource["status"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="archived">Archived</SelectItem></SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Archived resources leave the library and their emailed links stop working.</p>
            </div>
            <div className="grid gap-1.5">
              <Label>Who can get it</Label>
              <Select value={form.access} onValueChange={(v) => setForm({ ...form, access: v as AdminResource["access"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">Anyone (free download)</SelectItem>
                  <SelectItem value="email">Anyone who leaves an email</SelectItem>
                  <SelectItem value="member">Members</SelectItem>
                  <SelectItem value="vip">VIP members</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{ACCESS_HELP[form.access]}</p>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm"><span>Featured in the library</span><Switch checked={form.featured} onCheckedChange={(v) => setForm({ ...form, featured: v })} /></label>
            <div className="grid gap-1.5"><Label htmlFor="order">Sort order</Label><Input id="order" inputMode="numeric" value={form.sort_order} onChange={set("sort_order")} /><p className="text-xs text-muted-foreground">Lower numbers come first.</p></div>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} {r ? "Save changes" : "Create resource"}</Button>
          </CardContent>
        </Card>
        {r && (
          <Card>
            <CardContent className="grid gap-3 p-5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Requests</span><span className="tabular-nums">{r.request_count}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Downloads</span><span className="tabular-nums">{r.download_count}</span></div>
              {r.status === "published" && <Link href={`/library/${r.slug}`} target="_blank" className="inline-flex items-center gap-1 text-primary hover:underline">View page <ExternalLink className="size-3.5" /></Link>}
              <Button type="button" variant="ghost" className="justify-start px-0 text-destructive hover:text-destructive" onClick={remove}><Trash2 /> Delete resource</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </form>
  )
}
