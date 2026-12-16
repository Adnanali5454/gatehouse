/**
 * Demo content so a fresh install has something to look at: a few resources at every access
 * level, a kit and a members' post. Everything is invented. Safe to run twice (skips existing slugs).
 *
 *   npm run seed
 */
import { closeDb, sql } from "@/lib/db"
import { createKit, getKit, KitInput } from "@/lib/kits"
import { createPost, getPost, PostInput } from "@/lib/posts"
import { createResource, getResource, ResourceInput, saveResourceFile } from "@/lib/resources"

const text = (title: string) => Buffer.from(`${title}\n\nThis is demo content created by the Gatehouse seed script. Replace it with your own file.\n`)

const RESOURCES = [
  { slug: "launch-checklist", title: "Launch checklist", summary: "Forty things to check before you ship a product page.", category: "Checklists", access: "public", featured: true, tags: ["launch"] },
  { slug: "pricing-worksheet", title: "Pricing worksheet", summary: "Work out a price from costs, value and the competition in under an hour.", category: "Templates", access: "email", featured: true, tags: ["pricing"] },
  { slug: "cold-email-swipe-file", title: "Cold email swipe file", summary: "Twenty-five short emails that got replies, with notes on why.", category: "Guides", access: "email", tags: ["email", "sales"] },
  { slug: "quarterly-planning-board", title: "Quarterly planning board", summary: "The planning board we use every quarter, as a ready-made template.", category: "Templates", access: "member", tags: ["planning"] },
  { slug: "investor-update-template", title: "Investor update template", summary: "A monthly update format investors actually read.", category: "Templates", access: "vip", tags: ["fundraising"] },
] as const

async function main() {
  for (const r of RESOURCES) {
    if (await getResource(r.slug)) continue
    const created = await createResource(
      ResourceInput.parse({
        ...r,
        description: `## What is inside\n\n- A ready-to-use ${r.title.toLowerCase()}\n- Notes on how to adapt it\n\nMade for small teams that want to move fast without guessing.`,
        status: "published",
      }),
    )
    await saveResourceFile(created.id, { name: `${r.slug}.txt`, type: "text/plain", data: text(r.title) })
    console.log(`resource  ${r.slug} (${r.access})`)
  }

  if (!(await getKit("starter-kit"))) {
    const ids = await Promise.all(["pricing-worksheet", "cold-email-swipe-file", "launch-checklist"].map(async (s) => (await getResource(s))!.id))
    await createKit(KitInput.parse({ slug: "starter-kit", title: "Starter kit", summary: "Three of our most requested resources in one email.", access: "email", status: "published", resource_ids: ids }))
    console.log("kit       starter-kit")
  }

  if (!(await getPost("welcome"))) {
    await createPost(PostInput.parse({ slug: "welcome", title: "Welcome to the member area", summary: "What you get as a member and how to make the most of it.", body: "Thanks for joining.\n\n## What is here\n\n- Members-only templates in the library\n- Short updates like this one\n\nReply to any of our emails to tell us what you would like next.", status: "published", pinned: true }))
    console.log("post      welcome")
  }
  const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM resources`
  console.log(`done: ${n} resources in the library`)
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1 })
  .finally(() => closeDb())
