"use client"
import { useRouter } from "next/navigation"
import { use, useEffect, useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"

import { api, shortDate, timeAgo } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import type { AdminPerson } from "@/components/app/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

type Activity = {
  requests: { created_at: string; expires_at: string; uses: number; max_uses: number; resource_title: string | null; kit_title: string | null }[]
  downloads: { created_at: string; via: string; title: string | null; slug: string | null }[]
}

export default function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [p, setP] = useState<AdminPerson | null>(null)
  const [activity, setActivity] = useState<Activity | null>(null)
  const [notes, setNotes] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    api<{ person: AdminPerson; activity: Activity }>(`/api/admin/people/${id}`)
      .then((d) => { setP(d.person); setActivity(d.activity); setNotes(d.person.notes) })
      .catch((e) => setError(e.message))
  }, [id])

  async function patch(json: Partial<AdminPerson>, message = "Saved") {
    try { const d = await api<{ person: AdminPerson }>(`/api/admin/people/${id}`, { method: "PATCH", json }); setP(d.person); toast.success(message) } catch (err: any) { toast.error(err.message) }
  }
  async function remove() {
    if (!p || !confirm(`Delete ${p.email}? Their links and sessions end at once. This cannot be undone.`)) return
    try { await api(`/api/admin/people/${id}`, { method: "DELETE" }); toast.success("Deleted"); router.replace("/admin/people") } catch (err: any) { toast.error(err.message) }
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!p || !activity) return <Skeleton className="h-96" />

  return (
    <>
      <PageHeader title={p.email} description={`${p.name ? `${p.name} · ` : ""}joined ${shortDate(p.created_at)} via ${p.source}`} />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <CardContent className="grid gap-5 p-5">
            <div className="grid gap-1.5">
              <Label>Tier</Label>
              <Select value={p.tier} onValueChange={(v) => patch({ tier: v as AdminPerson["tier"] }, "Tier updated")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="lead">Lead</SelectItem><SelectItem value="member">Member</SelectItem><SelectItem value="vip">VIP</SelectItem></SelectContent>
              </Select>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm"><span>Agreed to updates</span><Switch checked={p.marketing_consent} onCheckedChange={(v) => patch({ marketing_consent: v })} /></label>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span><span className="font-medium">Blocked</span><span className="block text-xs text-muted-foreground">Signs them out and stops links and sign-in.</span></span>
              <Switch checked={p.blocked} onCheckedChange={(v) => patch({ blocked: v }, v ? "Blocked and signed out" : "Unblocked")} />
            </label>
            <div className="grid gap-1.5">
              <Label htmlFor="notes">Private notes</Label>
              <Textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
              <Button size="sm" variant="outline" disabled={notes === p.notes} onClick={() => patch({ notes })}>Save notes</Button>
            </div>
            <div className="grid gap-1 text-xs text-muted-foreground">
              <span>Last request: {timeAgo(p.last_request_at)}</span>
              <span>Last sign-in: {timeAgo(p.last_sign_in_at)}</span>
            </div>
            <Button variant="ghost" className="justify-start px-0 text-destructive hover:text-destructive" onClick={remove}><Trash2 /> Delete person</Button>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Requests</CardTitle></CardHeader>
            <CardContent>
              {activity.requests.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
                <ul className="divide-y text-sm">
                  {activity.requests.map((r, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 py-2">
                      <span>{r.kit_title ? `Kit: ${r.kit_title}` : r.resource_title ?? "Removed item"}</span>
                      <span className="shrink-0 text-muted-foreground">{r.uses}/{r.max_uses} used · {timeAgo(r.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Downloads</CardTitle></CardHeader>
            <CardContent>
              {activity.downloads.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
                <ul className="divide-y text-sm">
                  {activity.downloads.map((d, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 py-2">
                      <span>{d.title ?? "Removed resource"}</span>
                      <span className="shrink-0 text-muted-foreground">{d.via === "link" ? "emailed link" : d.via} · {timeAgo(d.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
