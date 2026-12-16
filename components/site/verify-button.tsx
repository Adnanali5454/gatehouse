"use client"
import { useState } from "react"
import { Loader2, LogIn } from "lucide-react"

import { NEXT_KEY, safeNext } from "@/components/site/sign-in-form"
import { Button } from "@/components/ui/button"

/** Signing in needs a click, so link scanners that open the email link do not use it up. */
export function VerifyButton({ token }: { token: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function go() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/portal/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Could not sign you in.")
      let next = "/portal"
      try { next = safeNext(sessionStorage.getItem(NEXT_KEY) || localStorage.getItem(NEXT_KEY)); localStorage.removeItem(NEXT_KEY); sessionStorage.removeItem(NEXT_KEY) } catch {}
      window.location.assign(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign you in.")
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-3">
      <Button size="lg" onClick={go} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <LogIn />} Sign in</Button>
      {error && <p className="text-sm text-destructive" role="alert">{error} <a href="/portal/login" className="underline">Get a new link</a></p>}
    </div>
  )
}
