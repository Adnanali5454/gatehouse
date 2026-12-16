import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { safeNext, SignInForm } from "@/components/site/sign-in-form"
import { membershipMode } from "@/lib/access"
import { currentMember } from "@/lib/members"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Sign in", robots: { index: false } }

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  if (await currentMember()) redirect(safeNext(next))
  const invite = membershipMode() === "invite"
  return (
    <div className="mx-auto max-w-sm space-y-6 py-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted-foreground">
          {invite
            ? "The member area is by invitation. Enter the email you were invited with and we will send you a sign-in link."
            : "No password needed. Enter your email and we will send you a link. New here? The same link creates your free membership."}
        </p>
      </div>
      <SignInForm next={next} />
    </div>
  )
}
