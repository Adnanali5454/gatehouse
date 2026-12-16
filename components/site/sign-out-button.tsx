"use client"
import { LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"

export function SignOutButton() {
  return (
    <Button variant="outline" size="sm" onClick={async () => { await fetch("/api/portal/sign-out", { method: "POST" }); window.location.assign("/library") }}>
      <LogOut /> Sign out
    </Button>
  )
}
