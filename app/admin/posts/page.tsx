"use client"
import { useCallback, useEffect, useState } from "react"
import { Pin, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { api, shortDate } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { StatusBadge } from "@/components/app/status-badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { slugify } from "@/lib/slug"

type Post = { id: string; slug: string; title: string; summary: string; body: string; access: "member" | "vip"; status: "draft" | "published"; pinned: boolean; published_at: string | null; updated_at: string }
const BLANK = { title: "", slug: "", summary: "", body: "", access: "member" as Post["access"], status: "draft" as Post["status"], pinned: false }

export default function Posts() {
  const [list, setList] = useState<Post[] | null>(null)
  const [editing, setEditing] = useState<Post | "new" | null>(null)
  const [form, setForm] = useState(BLANK)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => { api<{ posts: Post[] }>("/api/admin/posts").then((d) => setList(d.posts)).catch((e) => toast.error(e.message)) }, [])
  useEffect(load, [load])

  function open(p: Post | "new") {
    setEditing(p)
    setForm(p === "new" ? BLANK : { title: p.title, slug: p.slug, summary: p.summary, body: p.body, access: p.access, status: p.status, pinned: p.pinned })
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      if (editing === "new") await api("/api/admin/posts", { method: "POST", json: form })
      else if (editing) await api(`/api/admin/posts/${editing.id}`, { method: "PUT", json: form })
      toast.success(form.status === "published" ? "Published to the member area" : "Draft saved")
      setEditing(null)
      load()
    } catch (err: any) { toast.error(err.message) } finally { setBusy(false) }
  }
  async function remove(p: Post) {
    if (!confirm(`Delete "${p.title}"?`)) return
    try { await api(`/api/admin/posts/${p.id}`, { method: "DELETE" }); load() } catch (err: any) { toast.error(err.message) }
  }

  return (
    <>
      <PageHeader title="Posts" description="Updates, notes and announcements shown to signed-in members." actions={<Button onClick={() => open("new")}><Plus /> New post</Button>} />
      {!list ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">No posts yet. Welcome your members with one.</Card>
      ) : (
        <Card className="divide-y">
          {list.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-4 p-4">
              <button className="min-w-0 text-left" onClick={() => open(p)}>
                <div className="flex items-center gap-2">{p.pinned && <Pin className="size-3.5 text-primary" />}<span className="font-medium hover:text-primary">{p.title}</span></div>
                <div className="text-xs text-muted-foreground">{p.published_at ? `Published ${shortDate(p.published_at)}` : `Edited ${shortDate(p.updated_at)}`} · {p.access === "vip" ? "VIP only" : "All members"}</div>
              </button>
              <div className="flex shrink-0 items-center gap-2"><StatusBadge status={p.status} /><Button size="icon" variant="ghost" onClick={() => remove(p)} aria-label={`Delete ${p.title}`}><Trash2 /></Button></div>
            </div>
          ))}
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[calc(100vh-4rem)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{editing === "new" ? "New post" : "Edit post"}</DialogTitle><DialogDescription>Supports ## headings, - bullets, **bold** and [links](https://...).</DialogDescription></DialogHeader>
          <form id="post-form" onSubmit={save} className="grid gap-4">
            <div className="grid gap-1.5"><Label htmlFor="p-title">Title</Label><Input id="p-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value, ...(editing === "new" ? { slug: slugify(e.target.value) } : {}) })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="p-slug">Slug</Label><Input id="p-slug" required className="font-mono" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="p-sum">Summary</Label><Input id="p-sum" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="p-body">Body</Label><Textarea id="p-body" rows={12} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="grid gap-1.5"><Label>Audience</Label><Select value={form.access} onValueChange={(v) => setForm({ ...form, access: v as Post["access"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="member">All members</SelectItem><SelectItem value="vip">VIP only</SelectItem></SelectContent></Select></div>
              <div className="grid gap-1.5"><Label>Status</Label><Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Post["status"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Published</SelectItem></SelectContent></Select></div>
              <label className="flex items-end justify-between gap-2 pb-2 text-sm"><span>Pinned</span><Switch checked={form.pinned} onCheckedChange={(v) => setForm({ ...form, pinned: v })} /></label>
            </div>
          </form>
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="post-form" disabled={busy}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
