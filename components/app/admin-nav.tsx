"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const LINKS = [
  { href: "/admin", label: "Overview", match: (p: string) => p === "/admin" },
  { href: "/admin/resources", label: "Resources", match: (p: string) => p.startsWith("/admin/resources") },
  { href: "/admin/kits", label: "Kits", match: (p: string) => p.startsWith("/admin/kits") },
  { href: "/admin/people", label: "People", match: (p: string) => p.startsWith("/admin/people") },
  { href: "/admin/posts", label: "Posts", match: (p: string) => p.startsWith("/admin/posts") },
  { href: "/admin/downloads", label: "Downloads", match: (p: string) => p.startsWith("/admin/downloads") },
]

export function AdminNav() {
  const pathname = usePathname() ?? ""
  if (pathname.startsWith("/admin/login")) return null
  return (
    <nav className="flex items-center gap-1 overflow-x-auto text-sm">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground",
            l.match(pathname) && "bg-muted font-medium text-foreground",
          )}
        >
          {l.label}
        </Link>
      ))}
      <Link href="/library" target="_blank" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">
        View library ↗
      </Link>
    </nav>
  )
}
