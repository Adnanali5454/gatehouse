"use client"
import { useState } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export const NEXT_KEY = "gatehouse:next"
export const safeNext = (n: string | null | undefined) => (n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : "/portal")

export function SignInForm({ next }: { next?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle")
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setState("busy")
    setError(null)
    try {
      // The emailed link may open in this browser; remember where to go afterwards.
      try { sessionStorage.setItem(NEXT_KEY, safeNext(next)); localStorage.setItem(NEXT_KEY, safeNext(next)) } catch {}
      const res = await fetch("/api/portal/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), website: f.get("website") || "" }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Something went wrong.")
      setMessage(data.message)
      setState("done")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
      setState("idle")
    }
  }

  if (state === "done") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" /><p>{message}</p>
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="si-email">Email</Label>
        <Input id="si-email" name="email" type="email" required autoComplete="email" autoFocus placeholder="you@example.com" />
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden"><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <Button type="submit" disabled={state === "busy"}>{state === "busy" && <Loader2 className="animate-spin" />} Email me a sign-in link</Button>
    </form>
  )
}
