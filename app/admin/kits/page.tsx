"use client"
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"

import { api } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { StatusBadge } from "@/components/app/status-badge"
import type { AdminResource } from "@/components/app/resource-form"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { slugify } from "@/lib/slug"

type Kit = { id: string; slug: string; title: string; summary: string; thumbnail_url: string | null; access: AdminResource["access"]; status: "draft" | "published" | "archived"; sort_order: number; request_count: number; resource_ids: string[] }
const BLANK = { title: "", slug: "", summary: "", thumbnail_url: "", access: "email" as Kit["access"], status: "draft" as Kit["status"], sort_order: "0", resource_ids: [] as string[] }

export default function Kits() {
  const [list, setList] = useState<Kit[] | null>(null)
  const [resources, setResources] = useState<AdminResource[]>([])
  const [editing, setEditing] = useState<Kit | "new" | null>(null)
  const [form, setForm] = useState(BLANK)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => { api<{ kits: Kit[] }>("/api/admin/kits").then((d) => setList(d.kits)).catch((e) => toast.error(e.message)) }, [])
  useEffect(() => {
    load()
    api<{ resources: AdminResource[] }>("/api/admin/resources").then((d) => setResources(d.resources)).catch(() => {})
  }, [load])

  function open(k: Kit | "new") {
    setEditing(k)
    setForm(k === "new" ? BLANK : { title: k.title, slug: k.slug, summary: k.summary, thumbnail_url: k.thumbnail_url ?? "", access: k.access, status: k.status, sort_order: String(k.sort_order), resource_ids: k.resource_ids })
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const json = { ...form, thumbnail_url: form.thumbnail_url.trim() || null, sort_order: Number.parseInt(form.sort_order, 10) || 0 }
    try {
      if (editing === "new") await api("/api/admin/kits", { method: "POST", json })
      else if (editing) await api(`/api/admin/kits/${editing.id}`, { method: "PUT", json })
      toast.success("Kit saved")
      setEditing(null)
      load()
    } catch (err: any) { toast.error(err.message) } finally { setBusy(false) }
  }

  async function remove(k: Kit) {
    if (!confirm(`Delete the kit "${k.title}"? Its resources stay in the library.`)) return
    try { await api(`/api/admin/kits/${k.id}`, { method: "DELETE" }); load() } catch (err: any) { toast.error(err.message) }
  }

  const byId = new Map(resources.map((r) => [r.id, r]))
  const move = (i: number, d: -1 | 1) => {
    const ids = [...form.resource_ids]
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    setForm({ ...form, resource_ids: ids })
  }
  const available = resources.filter((r) => !form.resource_ids.includes(r.id))

  return (
    <>
      <PageHeader title="Kits" description="Bundles of resources delivered together, with one email or one click." actions={<Button onClick={() => open("new")}><Plus /> New kit</Button>} />
      {!list ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">No kits yet. A kit is a good way to give away a starter pack.</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="p-3">Kit</th><th className="p-3">Access</th><th className="p-3 text-right">Items</th><th className="p-3 text-right">Requests</th><th className="p-3">Status</th><th className="p-3" /></tr>
            </thead>
            <tbody className="divide-y">
              {list.map((k) => (
                <tr key={k.id} className="hover:bg-muted/30">
                  <td className="p-3"><button className="font-medium hover:text-primary" onClick={() => open(k)}>{k.title}</button><div className="font-mono text-xs text-muted-foreground">/kits/{k.slug}</div></td>
                  <td className="p-3"><StatusBadge status={k.access} /></td>
                  <td className="p-3 text-right tabular-nums">{k.resource_ids.length}</td>
                  <td className="p-3 text-right tabular-nums">{k.request_count}</td>
                  <td className="p-3"><StatusBadge status={k.status} /></td>
                  <td className="p-3 text-right">
                    {k.status === "published" && <Link href={`/kits/${k.slug}`} target="_blank" className="mr-2 text-xs text-primary hover:underline">View</Link>}
                    <Button size="icon" variant="ghost" onClick={() => remove(k)} aria-label={`Delete ${k.title}`}><Trash2 /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[calc(100vh-4rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "New kit" : "Edit kit"}</DialogTitle>
            <DialogDescription>The kit&apos;s access level applies to everything in it.</DialogDescription>
          </DialogHeader>
          <form id="kit-form" onSubmit={save} className="grid gap-4">
            <div className="grid gap-1.5"><Label htmlFor="k-title">Title</Label><Input id="k-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value, ...(editing === "new" ? { slug: slugify(e.target.value) } : {}) })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="k-slug">Slug</Label><Input id="k-slug" required className="font-mono" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="k-sum">Summary</Label><Textarea id="k-sum" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="k-thumb">Cover image URL</Label><Input id="k-thumb" type="url" value={form.thumbnail_url} onChange={(e) => setForm({ ...form, thumbnail_url: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5"><Label>Access</Label>
                <Select value={form.access} onValueChange={(v) => setForm({ ...form, access: v as Kit["access"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="public">Anyone</SelectItem><SelectItem value="email">Email required</SelectItem><SelectItem value="member">Members</SelectItem><SelectItem value="vip">VIP members</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5"><Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as Kit["status"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="archived">Archived</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Resources in this kit</Label>
              {form.resource_ids.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : (
                <ul className="divide-y rounded-md border text-sm">
                  {form.resource_ids.map((id, i) => {
                    const r = byId.get(id)
                    return (
                      <li key={id} className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="truncate">{r?.title ?? "Removed resource"}{r && r.status !== "published" && <span className="ml-2 text-xs text-amber-700">({r.status}, hidden)</span>}</span>
                        <span className="flex shrink-0">
                          <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp /></Button>
                          <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown /></Button>
                          <Button type="button" size="icon" variant="ghost" className="size-7" onClick={() => setForm({ ...form, resource_ids: form.resource_ids.filter((x) => x !== id) })} aria-label="Remove"><X /></Button>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
              {available.length > 0 && (
                <Select value="" onValueChange={(v) => setForm({ ...form, resource_ids: [...form.resource_ids, v] })}>
                  <SelectTrigger><SelectValue placeholder="Add a resource" /></SelectTrigger>
                  <SelectContent>{available.map((r) => <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>)}</SelectContent>
                </Select>
              )}
            </div>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="kit-form" disabled={busy}>Save kit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
