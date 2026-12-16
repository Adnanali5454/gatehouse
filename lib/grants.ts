import { grantPolicy, grantState, hashToken, isTokenShaped, newToken } from "@/lib/access"
import { sql } from "@/lib/db"
import { accessUrl, renderAccessEmail } from "@/lib/emails"
import { getKit, kitResources, type Kit } from "@/lib/kits"
import { isMailConfigured, sendMail } from "@/lib/mailer"
import { upsertPerson, type Person } from "@/lib/people"
import { getResource, resourceIssues, type Resource } from "@/lib/resources"
import { sendWebhook } from "@/lib/webhooks"

/**
 * Email-gated delivery. A visitor asks for an item with access "email"; we record them as a lead
 * and email a private link (an access grant) that works for a limited time and number of downloads.
 */

export type Item = { kind: "resource"; resource: Resource } | { kind: "kit"; kit: Kit }

export const itemTitle = (item: Item) => (item.kind === "resource" ? item.resource.title : item.kit.title)
export const itemSlug = (item: Item) => (item.kind === "resource" ? item.resource.slug : item.kit.slug)

/**
 * Record the request and email the link. Returns what happened for logging and tests; the HTTP
 * route answers the visitor the same way in every case.
 */
export async function requestItem(
  item: Item,
  input: { email: string; name?: string | null; consent?: boolean },
): Promise<{ outcome: "sent" | "blocked"; person: Person; created: boolean; token?: string }> {
  const policy = grantPolicy()
  const { token, hash } = newToken()

  const result = await sql.transaction(async (tx: any) => {
    const { person, created } = await upsertPerson({ email: input.email, name: input.name, consent: input.consent, source: "request" }, tx)
    if (person.blocked) return { person, created, blocked: true }
    await tx`UPDATE people SET request_count = request_count + 1, last_request_at = NOW() WHERE id = ${person.id}`
    if (item.kind === "resource") {
      await tx`UPDATE resources SET request_count = request_count + 1 WHERE id = ${item.resource.id}`
    } else {
      await tx`UPDATE kits SET request_count = request_count + 1 WHERE id = ${item.kit.id}`
    }
    await tx`
      INSERT INTO access_grants (token_hash, person_id, resource_id, kit_id, max_uses, expires_at)
      VALUES (${hash}, ${person.id}, ${item.kind === "resource" ? item.resource.id : null},
        ${item.kind === "kit" ? item.kit.id : null}, ${policy.maxUses}, NOW() + make_interval(hours => ${policy.hours}))`
    return { person, created, blocked: false }
  })

  if (result.blocked) return { outcome: "blocked", person: result.person, created: result.created }

  const mail = renderAccessEmail({ name: result.person.name, title: itemTitle(item), kind: item.kind, token, hours: policy.hours, maxUses: policy.maxUses })
  try {
    await sendMail({ to: result.person.email, ...mail })
  } catch (err) {
    console.error("[request] email failed:", err instanceof Error ? err.message : err)
  }
  if (!isMailConfigured() && process.env.NODE_ENV !== "production") console.log(`[request] dev link: ${accessUrl(token)}`)

  const who = { email: result.person.email, name: result.person.name, marketing_consent: result.person.marketing_consent }
  if (result.created) void sendWebhook("lead.created", { ...who, source: "request" })
  void sendWebhook("resource.requested", { ...who, kind: item.kind, slug: itemSlug(item), title: itemTitle(item) })
  return { outcome: "sent", person: result.person, created: result.created, token }
}

export interface Grant {
  id: string
  person_id: string
  resource_id: string | null
  kit_id: string | null
  uses: number
  max_uses: number
  expires_at: string
}

export async function findGrant(token: string): Promise<Grant | null> {
  if (!isTokenShaped(token)) return null
  const rows = await sql`SELECT id, person_id, resource_id, kit_id, uses, max_uses, expires_at FROM access_grants WHERE token_hash = ${hashToken(token)}`
  return rows[0] || null
}

/** The resources a grant covers, deliverable ones only. */
export async function grantItems(grant: Grant): Promise<{ title: string; kind: "resource" | "kit"; resources: Resource[] } | null> {
  if (grant.resource_id) {
    const r = await getResource(grant.resource_id)
    if (!r || r.status !== "published" || resourceIssues(r, !!r.file).length > 0) return null
    return { title: r.title, kind: "resource", resources: [r] }
  }
  const kit = grant.kit_id ? await getKit(grant.kit_id) : null
  if (!kit || kit.status !== "published") return null
  return { title: kit.title, kind: "kit", resources: await kitResources(kit) }
}

export type ConsumeResult = { ok: true; grant: Grant; resource: Resource } | { ok: false; status: number; reason: string }

/**
 * Spend one download from a grant on one of its resources. The UPDATE checks expiry and the use
 * count in the same statement, so concurrent downloads can never exceed max_uses.
 */
export async function consumeGrant(token: string, resourceId: string): Promise<ConsumeResult> {
  const grant = await findGrant(token)
  if (!grant) return { ok: false, status: 404, reason: "This link is not valid." }
  const state = grantState(grant)
  if (!state.ok) return state

  const items = await grantItems(grant)
  const resource = items?.resources.find((r) => r.id === resourceId)
  if (!resource) return { ok: false, status: 404, reason: "That file is not part of this link." }

  const claimed = await sql`
    UPDATE access_grants SET uses = uses + 1
    WHERE id = ${grant.id} AND uses < max_uses AND expires_at > NOW()
    RETURNING uses`
  if (!claimed[0]) return { ok: false, status: 429, reason: "This link has been used up. Request the resource again to get a fresh one." }
  return { ok: true, grant: { ...grant, uses: claimed[0].uses }, resource }
}
