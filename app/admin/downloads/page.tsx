"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { api, timeAgo } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

type Row = { id: number; via: "public" | "link" | "member"; created_at: string; resource_title: string | null; resource_slug: string | null; person_id: string | null; email: string | null; name: string | null }
const VIA: Record<Row["via"], string> = { public: "Public", link: "Emailed link", member: "Member" }
const PAGE = 50

export default function Downloads() {
  const [data, setData] = useState<{ rows: Row[]; total: number } | null>(null)
  const [via, setVia] = useState("all")
  const [page, setPage] = useState(0)
  useEffect(() => {
    api<{ rows: Row[]; total: number }>(`/api/admin/downloads?via=${via === "all" ? "" : via}&limit=${PAGE}&offset=${page * PAGE}`).then(setData).catch((e) => toast.error(e.message))
  }, [via, page])
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1

  return (
    <>
      <PageHeader
        title="Downloads"
        description="Every file handed out or link opened. Public downloads are anonymous."
        actions={
          <Select value={via} onValueChange={(v) => { setVia(v); setPage(0) }}>
            <SelectTrigger className="w-44" aria-label="Filter"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All downloads</SelectItem><SelectItem value="link">Emailed links</SelectItem><SelectItem value="member">Members</SelectItem><SelectItem value="public">Public</SelectItem></SelectContent>
          </Select>
        }
      />
      {!data ? <Skeleton className="h-64" /> : data.rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">No downloads yet.</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-3">Resource</th><th className="p-3">Who</th><th className="p-3">How</th><th className="p-3">When</th></tr></thead>
            <tbody className="divide-y">
              {data.rows.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-medium">{r.resource_title ?? <span className="text-muted-foreground">Removed resource</span>}</td>
                  <td className="p-3">{r.person_id ? <Link href={`/admin/people/${r.person_id}`} className="hover:text-primary">{r.email}</Link> : <span className="text-muted-foreground">Anonymous</span>}</td>
                  <td className="p-3 text-muted-foreground">{VIA[r.via]}</td>
                  <td className="p-3 text-muted-foreground" title={new Date(r.created_at).toLocaleString()}>{timeAgo(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t p-3 text-xs text-muted-foreground">
            <span>{data.total} downloads</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <span>Page {page + 1} of {pages}</span>
              <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        </Card>
      )}
    </>
  )
}
