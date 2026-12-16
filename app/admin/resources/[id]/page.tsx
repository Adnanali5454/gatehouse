"use client"
import { use, useEffect, useState } from "react"

import { api } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { ResourceForm, type AdminResource } from "@/components/app/resource-form"
import { Skeleton } from "@/components/ui/skeleton"

export default function EditResource({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [r, setR] = useState<AdminResource | null>(null)
  const [error, setError] = useState("")
  useEffect(() => { api<{ resource: AdminResource }>(`/api/admin/resources/${id}`).then((d) => setR(d.resource)).catch((e) => setError(e.message)) }, [id])
  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!r) return <Skeleton className="h-96" />
  return (
    <>
      <PageHeader title={r.title} description="Edit the resource, its file and who can get it." />
      <ResourceForm initial={r} />
    </>
  )
}
