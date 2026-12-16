"use client"
import { useState } from "react"
import { CheckCircle2, Loader2, Mail } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Email gate: asks for an address and emails a private link. Includes a honeypot field hidden from people. */
export function RequestForm({ kind, slug, consentLabel }: { kind: "resource" | "kit"; slug: string; consentLabel?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle")
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState("")

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setState("busy")
    setError(null)
    try {
      const res = await fetch(`/api/request/${kind}/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), name: f.get("name") || null, consent: f.get("consent") === "on", website: f.get("website") || "" }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.")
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
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-medium">{message}</p>
          <p className="mt-1 text-emerald-700">No email after a few minutes? Check your spam folder.</p>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="rf-email">Email</Label>
        <Input id="rf-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="rf-name">First name <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Input id="rf-name" name="name" autoComplete="given-name" maxLength={200} />
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label className="flex items-start gap-2 text-sm text-muted-foreground">
        <input type="checkbox" name="consent" className="mt-1 size-4 accent-[hsl(var(--primary))]" />
        <span>{consentLabel || "Also send me occasional updates. Unsubscribe any time."}</span>
      </label>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <Button type="submit" disabled={state === "busy"} className="w-full">
        {state === "busy" ? <Loader2 className="animate-spin" /> : <Mail />} Email me the link
      </Button>
    </form>
  )
}
