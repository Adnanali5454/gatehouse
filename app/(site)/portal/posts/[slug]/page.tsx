import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { RichText } from "@/components/site/rich-text"
import { canRead } from "@/lib/access"
import { currentMember } from "@/lib/members"
import { getPost } from "@/lib/posts"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false } }

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const member = await currentMember()
  if (!member) redirect(`/portal/login?next=${encodeURIComponent(`/portal/posts/${slug}`)}`)
  const post = await getPost(slug)
  if (!post || post.status !== "published" || !canRead(post.access, member.tier)) notFound()
  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <Link href="/portal" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Member area</Link>
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">{post.published_at && new Date(post.published_at).toLocaleDateString(undefined, { dateStyle: "long" })}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{post.title}</h1>
        {post.summary && <p className="text-lg text-muted-foreground">{post.summary}</p>}
      </header>
      <RichText text={post.body} />
    </article>
  )
}
