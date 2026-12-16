/**
 * The request, delivery and sign-in flows against a real Postgres. Email is not configured, so
 * nothing leaves the machine; webhooks are captured through a stubbed fetch.
 */
import { afterAll, beforeAll, beforeEach, expect, vi } from "vitest"

import { describif, hasIntegrationDb, itif } from "./setup"

const ON = hasIntegrationDb()
const u = () => Math.random().toString(36).slice(2, 8)
const hooks: Array<{ event: string; data: any }> = []
const req = (url: string, init?: RequestInit & { json?: unknown }) =>
  new Request(`https://library.example${url}`, {
    ...init,
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  })
const ctx = <T,>(params: T) => ({ params: Promise.resolve(params) })

describif(ON)("gatehouse flows", () => {
  let fileRes: { id: string; slug: string }
  let linkRes: { id: string; slug: string }
  let memberRes: { id: string; slug: string }
  let publicRes: { id: string; slug: string }
  let kit: { id: string; slug: string }

  beforeAll(async () => {
    vi.stubEnv("SMTP_HOST", "")
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://library.example")
    vi.stubEnv("GATEHOUSE_WEBHOOK_URL", "https://hooks.example/in")
    vi.stubEnv("MEMBERSHIP", "open")
    vi.stubEnv("ACCESS_LINK_DOWNLOADS", "3")
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body))
      hooks.push({ event: body.event, data: body.data })
      return new Response(null, { status: 204 })
    }))
    vi.spyOn(console, "log").mockImplementation(() => {})

    const { sql } = await import("@/lib/db")
    for (const t of ["download_events", "access_grants", "sign_in_links", "member_sessions", "kit_items", "kits", "resource_files", "resources", "posts", "people", "rate_limits"]) {
      await sql.query(`DELETE FROM ${t}`).catch(() => {})
    }
    const { createResource, ResourceInput, saveResourceFile } = await import("@/lib/resources")
    const mk = (over: Record<string, unknown>) => createResource(ResourceInput.parse({ title: "R", slug: `r-${u()}`, status: "published", ...over }))
    fileRes = await mk({ title: "Pricing worksheet", access: "email" })
    await saveResourceFile(fileRes.id, { name: "pricing worksheet.xlsx", type: "application/vnd.ms-excel", data: Buffer.from("cells") })
    linkRes = await mk({ title: "Swipe file", access: "email", delivery: "url", external_url: "https://docs.example/swipe" })
    memberRes = await mk({ title: "Board", access: "member" })
    await saveResourceFile(memberRes.id, { name: "board.pdf", type: "application/pdf", data: Buffer.from("%PDF") })
    publicRes = await mk({ title: "Checklist", access: "public" })
    await saveResourceFile(publicRes.id, { name: "checklist.txt", type: "text/plain", data: Buffer.from("check") })
    const { createKit, KitInput } = await import("@/lib/kits")
    kit = await createKit(KitInput.parse({ title: "Starter", slug: `kit-${u()}`, access: "email", status: "published", resource_ids: [fileRes.id, linkRes.id] }))
  })

  beforeEach(() => { hooks.length = 0 })

  afterAll(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  itif(ON)("a request creates a lead, a grant and webhooks; a second request reuses the person", async () => {
    const { requestItem } = await import("@/lib/grants")
    const { getResource } = await import("@/lib/resources")
    const resource = (await getResource(fileRes.id))!
    const first = await requestItem({ kind: "resource", resource }, { email: "  Ada@Example.com ", name: "Ada", consent: false })
    expect(first).toMatchObject({ outcome: "sent", created: true })
    expect(first.person).toMatchObject({ email: "ada@example.com", tier: "lead", name: "Ada", marketing_consent: false })
    await vi.waitFor(() => expect(hooks.map((h) => h.event).sort()).toEqual(["lead.created", "resource.requested"]))

    hooks.length = 0
    const second = await requestItem({ kind: "resource", resource }, { email: "ada@example.com", name: "Someone else", consent: true })
    expect(second.created).toBe(false)
    expect(second.person.name).toBe("Ada")
    await vi.waitFor(() => expect(hooks.map((h) => h.event)).toEqual(["resource.requested"]))

    const { findPerson } = await import("@/lib/people")
    const p = (await findPerson("ADA@example.com"))!
    expect(p).toMatchObject({ request_count: 2, marketing_consent: true })
    expect((await getResource(fileRes.id))!.request_count).toBe(2)
  })

  itif(ON)("an emailed link delivers up to its limit, even under concurrent clicks", async () => {
    const { requestItem, consumeGrant } = await import("@/lib/grants")
    const { getResource } = await import("@/lib/resources")
    const { token } = await requestItem({ kind: "resource", resource: (await getResource(fileRes.id))! }, { email: `race-${u()}@example.com` })
    const results = await Promise.all(Array.from({ length: 8 }, () => consumeGrant(token!, fileRes.id)))
    expect(results.filter((r) => r.ok)).toHaveLength(3)
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.status === 429)).toBe(true)
  })

  itif(ON)("a link only opens its own items, and stops when expired", async () => {
    const { requestItem, consumeGrant, findGrant } = await import("@/lib/grants")
    const { getResource } = await import("@/lib/resources")
    const { token } = await requestItem({ kind: "resource", resource: (await getResource(linkRes.id))! }, { email: `own-${u()}@example.com` })
    expect(await consumeGrant(token!, fileRes.id)).toMatchObject({ ok: false, status: 404 })
    expect(await consumeGrant("x".repeat(43), linkRes.id)).toMatchObject({ ok: false, status: 404 })
    const { sql } = await import("@/lib/db")
    const g = (await findGrant(token!))!
    await sql`UPDATE access_grants SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = ${g.id}`
    expect(await consumeGrant(token!, linkRes.id)).toMatchObject({ ok: false, status: 410 })
  })

  itif(ON)("a kit link covers every published item in the kit, in order", async () => {
    const { requestItem, consumeGrant, findGrant, grantItems } = await import("@/lib/grants")
    const { getKit } = await import("@/lib/kits")
    const { token } = await requestItem({ kind: "kit", kit: (await getKit(kit.id))! }, { email: `kit-${u()}@example.com` })
    const items = (await grantItems((await findGrant(token!))!))!
    expect(items.kind).toBe("kit")
    expect(items.resources.map((r) => r.id)).toEqual([fileRes.id, linkRes.id])
    expect(await consumeGrant(token!, linkRes.id)).toMatchObject({ ok: true })
    expect(await consumeGrant(token!, memberRes.id)).toMatchObject({ ok: false, status: 404 })
  })

  itif(ON)("archiving a resource stops its links", async () => {
    const { requestItem, consumeGrant } = await import("@/lib/grants")
    const { createResource, ResourceInput, saveResourceFile, getResource, updateResource } = await import("@/lib/resources")
    const r = await createResource(ResourceInput.parse({ title: "Temp", slug: `temp-${u()}`, status: "published" }))
    await saveResourceFile(r.id, { name: "t.txt", type: "text/plain", data: Buffer.from("t") })
    const { token } = await requestItem({ kind: "resource", resource: (await getResource(r.id))! }, { email: `arch-${u()}@example.com` })
    await updateResource(r.id, ResourceInput.parse({ title: "Temp", slug: r.slug, status: "archived" }))
    expect(await consumeGrant(token!, r.id)).toMatchObject({ ok: false, status: 404 })
  })

  itif(ON)("blocked people get no link and the visitor sees the same answer", async () => {
    const { upsertPerson, updatePerson } = await import("@/lib/people")
    const email = `blocked-${u()}@example.com`
    const { person } = await upsertPerson({ email, source: "test" })
    await updatePerson(person.id, { blocked: true })
    const { POST } = await import("@/app/api/request/[kind]/[slug]/route")
    const res = await POST(req("/x", { method: "POST", json: { email } }), ctx({ kind: "resource", slug: fileRes.slug }))
    expect(res.status).toBe(200)
    const { sql } = await import("@/lib/db")
    expect((await sql`SELECT COUNT(*)::int AS n FROM access_grants WHERE person_id = ${person.id}`)[0].n).toBe(0)
  })

  itif(ON)("the request endpoint: 404s, wrong access, honeypot, validation, and per-address limits", async () => {
    const { POST } = await import("@/app/api/request/[kind]/[slug]/route")
    const call = (kind: string, slug: string, json: unknown) => POST(req("/x", { method: "POST", json }), ctx({ kind, slug }))
    expect((await call("resource", "nope", { email: "a@example.com" })).status).toBe(404)
    expect((await call("widget", fileRes.slug, { email: "a@example.com" })).status).toBe(404)
    expect((await call("resource", memberRes.slug, { email: "a@example.com" })).status).toBe(400)
    expect((await call("resource", publicRes.slug, { email: "a@example.com" })).status).toBe(400)
    expect((await call("resource", fileRes.slug, { email: "not-an-email" })).status).toBe(400)

    const bot = `bot-${u()}@example.com`
    const trap = await call("resource", fileRes.slug, { email: bot, website: "http://spam.example" })
    expect(trap.status).toBe(200)
    const { findPerson } = await import("@/lib/people")
    expect(await findPerson(bot)).toBeNull()

    const email = `limit-${u()}@example.com`
    for (let i = 0; i < 7; i++) expect((await call("kit", kit.slug, { email })).status).toBe(200)
    const { sql } = await import("@/lib/db")
    const [{ n }] = await sql`SELECT COUNT(*)::int AS n FROM access_grants g JOIN people p ON p.id = g.person_id WHERE p.email = ${email}`
    expect(n).toBe(5)
  })

  itif(ON)("the access download route serves the file, records it, then refuses when used up", async () => {
    const { requestItem } = await import("@/lib/grants")
    const { getResource } = await import("@/lib/resources")
    const { token } = await requestItem({ kind: "resource", resource: (await getResource(fileRes.id))! }, { email: `dl-${u()}@example.com` })
    const { GET } = await import("@/app/api/access/[token]/download/route")
    const get = () => GET(req(`/api/access/${token}/download?r=${fileRes.id}`), ctx({ token: token! }))
    const ok = await get()
    expect(ok.status).toBe(200)
    expect(ok.headers.get("content-disposition")).toContain("pricing worksheet.xlsx")
    expect(ok.headers.get("cache-control")).toContain("no-store")
    expect(Buffer.from(await ok.arrayBuffer()).toString()).toBe("cells")
    await get()
    await get()
    const done = await get()
    expect(done.status).toBe(429)
    expect((await GET(req(`/x?r=not-a-uuid`), ctx({ token: token! }))).status).toBe(404)

    const linkToken = (await requestItem({ kind: "resource", resource: (await getResource(linkRes.id))! }, { email: `dl2-${u()}@example.com` })).token!
    const redirect = await GET(req(`/x?r=${linkRes.id}`), ctx({ token: linkToken }))
    expect(redirect.status).toBe(303)
    expect(redirect.headers.get("location")).toBe("https://docs.example/swipe")

    const { downloadLog } = await import("@/lib/stats")
    const log = await downloadLog({ via: "link" })
    expect(log.rows[0]).toMatchObject({ via: "link", resource_title: "Swipe file" })
  })

  itif(ON)("public downloads need nothing; the library feed leaks nothing gated", async () => {
    const { GET } = await import("@/app/api/resources/[slug]/download/route")
    const res = await GET(req("/x"), ctx({ slug: publicRes.slug }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe("check")
    const feed = await (await import("@/app/api/library/route")).GET(req("/api/library"))
    const body = await feed.text()
    expect(body).toContain("Pricing worksheet")
    expect(body).not.toContain("docs.example/swipe")
    expect(body).not.toContain("@example.com")
    expect(feed.headers.get("access-control-allow-origin")).toBe("*")
  })

  itif(ON)("open membership: a sign-in link makes a member, works once, and gives a session", async () => {
    const { startSignIn, completeSignIn, memberFromToken, endSession } = await import("@/lib/members")
    const email = `member-${u()}@example.com`
    const start = await startSignIn(email)
    expect(start.outcome).toBe("sent")
    const done = (await completeSignIn(start.token!))!
    expect(done.person).toMatchObject({ email, tier: "member" })
    await vi.waitFor(() => expect(hooks.some((h) => h.event === "member.signed_in" && h.data.email === email)).toBe(true))
    expect(await completeSignIn(start.token!)).toBeNull()

    const member = await memberFromToken(done.sessionToken)
    expect(member?.email).toBe(email)
    expect(await memberFromToken("y".repeat(43))).toBeNull()
    await endSession(done.sessionToken)
    expect(await memberFromToken(done.sessionToken)).toBeNull()
  })

  itif(ON)("sign-in links expire, and the two clicks of a double-submit cannot both win", async () => {
    const { startSignIn, completeSignIn } = await import("@/lib/members")
    const { sql } = await import("@/lib/db")
    const { hashToken } = await import("@/lib/access")
    const a = await startSignIn(`exp-${u()}@example.com`)
    await sql`UPDATE sign_in_links SET expires_at = NOW() - INTERVAL '1 second' WHERE token_hash = ${hashToken(a.token!)}`
    expect(await completeSignIn(a.token!)).toBeNull()
    const b = await startSignIn(`twice-${u()}@example.com`)
    const both = await Promise.all([completeSignIn(b.token!), completeSignIn(b.token!)])
    expect(both.filter(Boolean)).toHaveLength(1)
  })

  itif(ON)("invite mode keeps strangers and leads out but lets members in", async () => {
    vi.stubEnv("MEMBERSHIP", "invite")
    try {
      const { startSignIn, completeSignIn } = await import("@/lib/members")
      const { findPerson, upsertPerson } = await import("@/lib/people")
      const stranger = `stranger-${u()}@example.com`
      expect((await startSignIn(stranger)).outcome).toBe("not_allowed")
      expect(await findPerson(stranger)).toBeNull()
      const lead = `lead-${u()}@example.com`
      await upsertPerson({ email: lead, source: "test" })
      expect((await startSignIn(lead)).outcome).toBe("not_allowed")
      const invited = `vip-${u()}@example.com`
      await upsertPerson({ email: invited, source: "admin", tier: "vip" })
      const s = await startSignIn(invited)
      expect(s.outcome).toBe("sent")
      expect((await completeSignIn(s.token!))!.person.tier).toBe("vip")
    } finally {
      vi.stubEnv("MEMBERSHIP", "open")
    }
  })

  itif(ON)("blocking signs a member out at once and stops new sign-ins", async () => {
    const { startSignIn, completeSignIn, memberFromToken } = await import("@/lib/members")
    const { updatePerson } = await import("@/lib/people")
    const s = await startSignIn(`blockme-${u()}@example.com`)
    const done = (await completeSignIn(s.token!))!
    await updatePerson(done.person.id, { blocked: true })
    expect(await memberFromToken(done.sessionToken)).toBeNull()
    expect((await startSignIn(done.person.email)).outcome).toBe("blocked")
  })

  itif(ON)("the verify route sets an http-only session cookie; the sign-in route answers the same for everyone", async () => {
    const { startSignIn } = await import("@/lib/members")
    const s = await startSignIn(`cookie-${u()}@example.com`)
    const { POST: verify } = await import("@/app/api/portal/verify/route")
    const res = await verify(req("/api/portal/verify", { method: "POST", json: { token: s.token } }))
    expect(res.status).toBe(200)
    const cookie = res.headers.get("set-cookie") || ""
    expect(cookie).toMatch(/^member_session=/)
    expect(cookie.toLowerCase()).toContain("httponly")
    expect((await verify(req("/x", { method: "POST", json: { token: s.token } }))).status).toBe(400)

    vi.stubEnv("MEMBERSHIP", "invite")
    try {
      const { POST: signIn } = await import("@/app/api/portal/sign-in/route")
      const a = await (await signIn(req("/x", { method: "POST", json: { email: `nobody-${u()}@example.com` } }))).json()
      const b = await (await signIn(req("/x", { method: "POST", json: { email: s.token ? `cookie-${u()}@example.com` : "" } }))).json()
      expect(a).toEqual(b)
    } finally {
      vi.stubEnv("MEMBERSHIP", "open")
    }
  })

  itif(ON)("posts: VIP posts stay hidden from members, published_at survives edits", async () => {
    const { createPost, updatePost, postsFor, PostInput } = await import("@/lib/posts")
    const m = await createPost(PostInput.parse({ title: "For all", slug: `all-${u()}`, status: "published" }))
    const v = await createPost(PostInput.parse({ title: "VIP only", slug: `vip-${u()}`, status: "published", access: "vip" }))
    await createPost(PostInput.parse({ title: "Draft", slug: `d-${u()}` }))
    const forMember = (await postsFor("member")).map((p) => p.id)
    expect(forMember).toContain(m.id)
    expect(forMember).not.toContain(v.id)
    expect((await postsFor("vip")).map((p) => p.id)).toContain(v.id)
    expect(await postsFor("lead")).toEqual([])
    expect(await postsFor(null)).toEqual([])
    await new Promise((r) => setTimeout(r, 20))
    const edited = (await updatePost(m.id, PostInput.parse({ title: "Edited", slug: m.slug, status: "published" })))!
    expect(new Date(edited.published_at!).getTime()).toBe(new Date(m.published_at!).getTime())
  })

  itif(ON)("imports only ever raise a tier; slugs are unique; kits reject missing resources", async () => {
    const { importPeople, parsePeopleCsv, upsertPerson, findPerson } = await import("@/lib/people")
    const vip = `keepvip-${u()}@example.com`
    await upsertPerson({ email: vip, source: "test", tier: "vip" })
    const lead = `raise-${u()}@example.com`
    await upsertPerson({ email: lead, source: "test" })
    const fresh = `fresh-${u()}@example.com`
    const r = await importPeople(parsePeopleCsv(`email,tier\n${vip},lead\n${lead},member\n${fresh},`).rows, "member")
    expect(r).toEqual({ created: 1, updated: 2 })
    expect((await findPerson(vip))!.tier).toBe("vip")
    expect((await findPerson(lead))!.tier).toBe("member")
    expect((await findPerson(fresh))!).toMatchObject({ tier: "member", source: "import" })

    const { createResource, ResourceInput } = await import("@/lib/resources")
    const { SlugTakenError } = await import("@/lib/fields")
    await expect(createResource(ResourceInput.parse({ title: "Dup", slug: fileRes.slug }))).rejects.toBeInstanceOf(SlugTakenError)
    const { createKit, KitInput } = await import("@/lib/kits")
    await expect(createKit(KitInput.parse({ title: "Bad", slug: `bad-${u()}`, resource_ids: ["00000000-0000-4000-8000-000000000000"] }))).rejects.toMatchObject({ code: "23503" })
  })

  itif(ON)("stats and cleanup", async () => {
    const { overview } = await import("@/lib/stats")
    const s = await overview(7)
    expect(s.daily).toHaveLength(7)
    expect(s.people.total).toBeGreaterThan(5)
    expect(s.requests).toBeGreaterThan(3)
    expect(s.downloads.link).toBeGreaterThan(0)
    expect(s.top[0].downloads).toBeGreaterThanOrEqual(s.top[s.top.length - 1].downloads)

    const { purgeExpired } = await import("@/lib/members")
    const { sql } = await import("@/lib/db")
    await sql`UPDATE sign_in_links SET expires_at = NOW() - INTERVAL '2 days'`
    const out = await purgeExpired()
    expect(out.links).toBeGreaterThan(0)
    expect((await sql`SELECT COUNT(*)::int AS n FROM sign_in_links`)[0].n).toBe(0)
  })
})
