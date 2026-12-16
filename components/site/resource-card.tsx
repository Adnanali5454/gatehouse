import Link from "next/link"
import { FileText, Layers } from "lucide-react"

import { LEVEL_LABEL, type AccessLevel } from "@/lib/access"
import { cn } from "@/lib/utils"

const LEVEL_TONE: Record<AccessLevel, string> = {
  public: "bg-emerald-50 text-emerald-700",
  email: "bg-sky-50 text-sky-700",
  member: "bg-teal-50 text-teal-700",
  vip: "bg-amber-50 text-amber-700",
}

export function AccessTag({ level }: { level: AccessLevel }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", LEVEL_TONE[level])}>{LEVEL_LABEL[level]}</span>
}

export function ItemCard({ href, title, summary, thumbnail, access, eyebrow, kit }: { href: string; title: string; summary: string; thumbnail: string | null; access: AccessLevel; eyebrow?: string; kit?: boolean }) {
  return (
    <Link href={href} className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative aspect-[16/9] bg-muted">
        {thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnail} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <div className="grid size-full place-items-center text-muted-foreground/50">{kit ? <Layers className="size-10" /> : <FileText className="size-10" />}</div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs uppercase tracking-wide text-muted-foreground">{eyebrow}</span>
          <AccessTag level={access} />
        </div>
        <h3 className="font-semibold leading-snug group-hover:text-primary">{title}</h3>
        {summary && <p className="line-clamp-3 text-sm text-muted-foreground">{summary}</p>}
      </div>
    </Link>
  )
}
