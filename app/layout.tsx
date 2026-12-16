import type { Metadata } from "next"
import { siteName } from "@/lib/site"
import "./globals.css"

export function generateMetadata(): Metadata {
  return {
    title: { default: siteName(), template: `%s · ${siteName()}` },
    description: process.env.NEXT_PUBLIC_SITE_DESCRIPTION || "Guides, templates and tools, free to download.",
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  )
}
