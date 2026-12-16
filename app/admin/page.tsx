"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { CheckCircle2, CircleAlert, Download, Inbox, UserCheck, Users } from "lucide-react"

import { api } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { StatusBadge } from "@/components/app/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

type Stats = {
  days: number
  people: { total: number; leads: number; members: number; vips: number; new_people: number; consented: number }
  requests: number
  downloads: { total: number; public: number; link: number; member: number }
  active_members: number
  top: { id: string; title: string; slug: string; access: string; downloads: number; request_count: number }[]
  daily: { day: string; requests: number; downloads: number }[]
  setup: { smtp: boolean; public_url: boolean; webhooks: number; cron: boolean; membership: "open" | "invite" }
}

function Stat({ icon: Icon, label, value, hint }: { icon: any; label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4" /> {label}</div>
        <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

export default function Overview() {
  const [s, setS] = useState<Stats | null>(null)
  const [error, setError] = useState("")
  useEffect(() => { api<Stats>("/api/admin/stats").then(setS).catch((e) => setError(e.message)) }, [])

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!s) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>

  const max = Math.max(1, ...s.daily.map((d) => Math.max(d.requests, d.downloads)))
  const steps = [
    { done: s.setup.smtp, label: "Email delivery", hint: "Set SMTP_HOST and friends. Without it, links are only printed to the server log." },
    { done: s.setup.public_url, label: "Public https URL", hint: "Set NEXT_PUBLIC_APP_URL so emailed links point at your site." },
    { done: s.setup.cron, label: "Daily cleanup", hint: "Set CRON_SECRET (16+ characters) and call /api/cron/cleanup daily." },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={`Last ${s.days} days. Membership is ${s.setup.membership === "open" ? "open: anyone can sign in and becomes a member" : "invite only: only people you mark as members can sign in"}.`}
        actions={<Button asChild><Link href="/admin/resources/new">New resource</Link></Button>}
      />

      {steps.some((x) => !x.done) && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader className="pb-2"><CardTitle className="text-base">Finish setting up</CardTitle></CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-3">
            {steps.map((x) => (
              <div key={x.label} className="flex items-start gap-2 text-sm">
                {x.done ? <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" /> : <CircleAlert className="mt-0.5 size-4 text-amber-600" />}
                <div><div className="font-medium">{x.label}</div>{!x.done && <div className="text-xs text-muted-foreground">{x.hint}</div>}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Users} label="People" value={s.people.total} hint={`${s.people.new_people} new · ${s.people.consented} opted in to updates`} />
        <Stat icon={UserCheck} label="Members" value={s.people.members + s.people.vips} hint={`${s.people.vips} VIP · ${s.active_members} active`} />
        <Stat icon={Inbox} label="Requests" value={s.requests} hint="Emailed links sent" />
        <Stat icon={Download} label="Downloads" value={s.downloads.total} hint={`${s.downloads.link} by link · ${s.downloads.member} members · ${s.downloads.public} public`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Daily activity</CardTitle></CardHeader>
          <CardContent>
            <div className="flex h-40 items-end gap-[3px]" role="img" aria-label="Requests and downloads per day">
              {s.daily.map((d) => (
                <div key={d.day} className="group relative flex h-full flex-1 items-end gap-px" title={`${d.day}: ${d.requests} requests, ${d.downloads} downloads`}>
                  <div className="w-1/2 rounded-t-sm bg-sky-400/80" style={{ height: `${(d.requests / max) * 100}%` }} />
                  <div className="w-1/2 rounded-t-sm bg-primary" style={{ height: `${(d.downloads / max) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sky-400/80" /> Requests</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" /> Downloads</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Top resources</CardTitle></CardHeader>
          <CardContent>
            {s.top.length === 0 ? <p className="text-sm text-muted-foreground">No resources yet.</p> : (
              <ul className="divide-y text-sm">
                {s.top.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/resources/${r.id}`} className="truncate font-medium hover:text-primary">{r.title}</Link>
                    <div className="flex shrink-0 items-center gap-2 text-muted-foreground"><StatusBadge status={r.access} /> <span className="tabular-nums">{r.downloads}</span></div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
