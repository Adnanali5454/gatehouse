"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Plus, Search } from "lucide-react"
import { toast } from "sonner"

import { api, fileSize } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { StatusBadge } from "@/components/app/status-badge"
import type { AdminResource } from "@/components/app/resource-form"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

function problem(r: AdminResource): string | null {
  if (r.delivery === "file" && !r.file) return "No file"
  if (r.delivery === "url" && !r.external_url) return "No link"
  return null
}

export default function Resources() {
  const [list, setList] = useState<AdminResource[] | null>(null)
  const [q, setQ] = useState("")
  useEffect(() => {
    const t = setTimeout(() => {
      api<{ resources: AdminResource[] }>(`/api/admin/resources?q=${encodeURIComponent(q)}`).then((d) => setList(d.resources)).catch((e) => toast.error(e.message))
    }, 200)
    return () => clearTimeout(t)
  }, [q])

  return (
    <>
      <PageHeader title="Resources" description="Everything in your library: files and links, with who can get them." actions={<Button asChild><Link href="/admin/resources/new"><Plus /> New resource</Link></Button>} />
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, summary or tag" className="pl-9" aria-label="Search resources" />
      </div>
      {!list ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">{q ? "No matches." : "No resources yet. Create your first one."}</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr><th className="p-3">Title</th><th className="p-3">Access</th><th className="p-3">Delivery</th><th className="p-3 text-right">Requests</th><th className="p-3 text-right">Downloads</th><th className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y">
              {list.map((r) => {
                const p = problem(r)
                return (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="p-3"><Link href={`/admin/resources/${r.id}`} className="font-medium hover:text-primary">{r.title}</Link><div className="text-xs text-muted-foreground">{r.category || "Uncategorised"}{r.featured && " · Featured"}</div></td>
                    <td className="p-3"><StatusBadge status={r.access} /></td>
                    <td className="p-3 text-muted-foreground">{p ? <span className="font-medium text-amber-700">{p}</span> : r.delivery === "url" ? "Link" : fileSize(r.file?.size_bytes)}</td>
                    <td className="p-3 text-right tabular-nums">{r.request_count}</td>
                    <td className="p-3 text-right tabular-nums">{r.download_count}</td>
                    <td className="p-3"><StatusBadge status={r.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}
