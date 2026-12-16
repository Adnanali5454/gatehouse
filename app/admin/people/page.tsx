"use client"
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { Download, Plus, Search, Upload } from "lucide-react"
import { toast } from "sonner"

import { api, timeAgo } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { StatusBadge } from "@/components/app/status-badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import type { AdminPerson } from "@/components/app/types"

const PAGE = 50

export default function People() {
  const [data, setData] = useState<{ people: AdminPerson[]; total: number } | null>(null)
  const [q, setQ] = useState("")
  const [tier, setTier] = useState("all")
  const [page, setPage] = useState(0)
  const [dialog, setDialog] = useState<"add" | "import" | null>(null)
  const [add, setAdd] = useState({ email: "", name: "", tier: "member" })
  const [csv, setCsv] = useState({ text: "", tier: "member" })
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api<{ people: AdminPerson[]; total: number }>(`/api/admin/people?tier=${tier}&q=${encodeURIComponent(q)}&limit=${PAGE}&offset=${page * PAGE}`).then(setData).catch((e) => toast.error(e.message))
  }, [q, tier, page])
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t) }, [load])

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await api("/api/admin/people", { method: "POST", json: { email: add.email, name: add.name || null, tier: add.tier } })
      toast.success("Added. They can sign in with that email now.")
      setDialog(null)
      setAdd({ email: "", name: "", tier: "member" })
      load()
    } catch (err: any) { toast.error(err.message) } finally { setBusy(false) }
  }

  async function submitImport(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api<{ created: number; updated: number; skipped: number[] }>("/api/admin/people/import", { method: "POST", json: { csv: csv.text, default_tier: csv.tier } })
      toast.success(`Imported: ${r.created} new, ${r.updated} already known${r.skipped.length ? `, ${r.skipped.length} rows skipped` : ""}`)
      setDialog(null)
      setCsv({ text: "", tier: "member" })
      load()
    } catch (err: any) { toast.error(err.message) } finally { setBusy(false) }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1
  const exportHref = `/api/admin/people/export?tier=${tier}&q=${encodeURIComponent(q)}`

  return (
    <>
      <PageHeader
        title="People"
        description="Everyone who requested a resource or can sign in. Leads become members when they sign in (open membership) or when you upgrade them."
        actions={
          <>
            <Button variant="outline" asChild><a href={exportHref}><Download /> Export CSV</a></Button>
            <Button variant="outline" onClick={() => setDialog("import")}><Upload /> Import</Button>
            <Button onClick={() => setDialog("add")}><Plus /> Add person</Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search email or name" className="pl-9" aria-label="Search people" />
        </div>
        <Select value={tier} onValueChange={(v) => { setTier(v); setPage(0) }}>
          <SelectTrigger className="w-40" aria-label="Tier"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All tiers</SelectItem><SelectItem value="lead">Leads</SelectItem><SelectItem value="member">Members</SelectItem><SelectItem value="vip">VIP</SelectItem></SelectContent>
        </Select>
      </div>

      {!data ? <Skeleton className="h-64" /> : data.people.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">{q || tier !== "all" ? "No one matches." : "No one yet. People appear here when they request a resource or sign in."}</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="p-3">Person</th><th className="p-3">Tier</th><th className="p-3 text-right">Requests</th><th className="p-3">Updates</th><th className="p-3">Last seen</th><th className="p-3">Joined</th></tr>
            </thead>
            <tbody className="divide-y">
              {data.people.map((p) => (
                <tr key={p.id} className="hover:bg-muted/30">
                  <td className="p-3"><Link href={`/admin/people/${p.id}`} className="font-medium hover:text-primary">{p.email}</Link>{p.name && <div className="text-xs text-muted-foreground">{p.name}</div>}</td>
                  <td className="p-3"><div className="flex gap-1"><StatusBadge status={p.tier} />{p.blocked && <StatusBadge status="blocked" />}</div></td>
                  <td className="p-3 text-right tabular-nums">{p.request_count}</td>
                  <td className="p-3 text-muted-foreground">{p.marketing_consent ? "Opted in" : "No"}</td>
                  <td className="p-3 text-muted-foreground">{timeAgo(p.last_sign_in_at ?? p.last_request_at)}</td>
                  <td className="p-3 text-muted-foreground">{timeAgo(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t p-3 text-xs text-muted-foreground">
            <span>{data.total} {data.total === 1 ? "person" : "people"}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <span>Page {page + 1} of {pages}</span>
              <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        </Card>
      )}

      <Dialog open={dialog === "add"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add a person</DialogTitle><DialogDescription>Use this to invite members when membership is invite only. No email is sent; tell them to sign in.</DialogDescription></DialogHeader>
          <form id="add-form" onSubmit={submitAdd} className="grid gap-4">
            <div className="grid gap-1.5"><Label htmlFor="a-email">Email</Label><Input id="a-email" type="email" required value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label htmlFor="a-name">Name</Label><Input id="a-name" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Tier</Label>
              <Select value={add.tier} onValueChange={(v) => setAdd({ ...add, tier: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="lead">Lead</SelectItem><SelectItem value="member">Member</SelectItem><SelectItem value="vip">VIP</SelectItem></SelectContent></Select>
            </div>
          </form>
          <DialogFooter><Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="submit" form="add-form" disabled={busy}>Add</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "import"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-h-[calc(100vh-4rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>Import people from CSV</DialogTitle><DialogDescription>First line is a header with an <code>email</code> column. Optional: <code>name</code>, <code>tier</code> (lead, member, vip), <code>consent</code> (yes/no). Known people keep their data; a tier only ever goes up.</DialogDescription></DialogHeader>
          <form id="import-form" onSubmit={submitImport} className="grid gap-4">
            <Input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv({ ...csv, text: await f.text() }) }} aria-label="CSV file" />
            <Textarea rows={8} className="font-mono text-xs" value={csv.text} onChange={(e) => setCsv({ ...csv, text: e.target.value })} placeholder={"email,name,tier\nada@example.com,Ada,member"} required />
            <div className="grid gap-1.5"><Label>Tier for rows without one</Label>
              <Select value={csv.tier} onValueChange={(v) => setCsv({ ...csv, tier: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="lead">Lead</SelectItem><SelectItem value="member">Member</SelectItem><SelectItem value="vip">VIP</SelectItem></SelectContent></Select>
            </div>
          </form>
          <DialogFooter><Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="submit" form="import-form" disabled={busy || !csv.text.trim()}>Import</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
