import Link from "next/link"
import { currentMember } from "@/lib/members"
import { siteName } from "@/lib/site"

export const dynamic = "force-dynamic"

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const name = siteName()
  const member = await currentMember().catch(() => null)
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
          <Link href="/library" className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">{name.slice(0, 1).toUpperCase()}</span>
            {name}
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/library" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Library</Link>
            {member ? (
              <Link href="/portal" className="rounded-md bg-accent px-3 py-1.5 font-medium text-accent-foreground">Member area</Link>
            ) : (
              <Link href="/portal/login" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Sign in</Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-6 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} {name}</span>
          <span>We only email you what you ask for.</span>
        </div>
      </footer>
    </div>
  )
}
