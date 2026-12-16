import type { Metadata } from "next"
import Link from "next/link"

import { VerifyButton } from "@/components/site/verify-button"
import { isTokenShaped } from "@/lib/access"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Confirm sign-in", robots: { index: false }, referrer: "no-referrer" }

export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams
  return (
    <div className="mx-auto max-w-sm space-y-6 py-6 text-center">
      {isTokenShaped(token) ? (
        <>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">One more click</h1>
            <p className="text-sm text-muted-foreground">Press the button to finish signing in on this device. The link works once.</p>
          </div>
          <VerifyButton token={token} />
        </>
      ) : (
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Link not valid</h1>
          <p className="text-sm text-muted-foreground">Copy the whole link from the email, or <Link href="/portal/login" className="text-primary underline">ask for a new one</Link>.</p>
        </div>
      )}
    </div>
  )
}
