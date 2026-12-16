import crypto from "crypto"

/**
 * Who may get what. Pure functions, unit tested.
 *
 * Resources and kits carry an access level:
 *   public  anyone can download, no email asked
 *   email   the visitor leaves an email address and gets a private link by email
 *   member  signed-in members (and VIPs) download directly; others are asked to sign in
 *   vip     signed-in VIP members only
 *
 * People carry a tier: lead (left an email), member (can sign in), vip.
 */

export const ACCESS_LEVELS = ["public", "email", "member", "vip"] as const
export type AccessLevel = (typeof ACCESS_LEVELS)[number]
export const TIERS = ["lead", "member", "vip"] as const
export type Tier = (typeof TIERS)[number]

const LEVEL_RANK: Record<AccessLevel, number> = { public: 0, email: 1, member: 2, vip: 3 }
const TIER_RANK: Record<Tier, number> = { lead: 1, member: 2, vip: 3 }

export interface Viewer {
  /** null for an anonymous visitor */
  tier: Tier | null
  blocked?: boolean
}

export type Decision =
  | { kind: "download" }
  | { kind: "ask_email" }
  | { kind: "sign_in"; tier: "member" | "vip" }
  | { kind: "upgrade"; tier: "vip" }
  | { kind: "blocked" }

/** What to show a viewer for an item with this access level. */
export function decide(level: AccessLevel, viewer: Viewer | null): Decision {
  if (viewer?.blocked) return level === "public" ? { kind: "download" } : { kind: "blocked" }
  if (level === "public") return { kind: "download" }
  const signedIn = viewer?.tier && TIER_RANK[viewer.tier] >= TIER_RANK.member ? viewer.tier : null
  if (signedIn && TIER_RANK[signedIn] >= LEVEL_RANK[level]) return { kind: "download" }
  if (level === "email") return { kind: "ask_email" }
  if (level === "vip" && signedIn) return { kind: "upgrade", tier: "vip" }
  return { kind: "sign_in", tier: level }
}

/** Can a signed-in person read a members' post? */
export function canRead(postAccess: "member" | "vip", tier: Tier | null): boolean {
  if (!tier) return false
  return TIER_RANK[tier] >= LEVEL_RANK[postAccess]
}

/** The tier a person gets when they sign in. Open membership turns a lead into a member; it never lowers a tier. */
export function tierAfterSignIn(current: Tier | null, mode: MembershipMode): Tier | null {
  if (current === "member" || current === "vip") return current
  return mode === "open" ? "member" : null
}

export type MembershipMode = "open" | "invite"
export function membershipMode(): MembershipMode {
  return (process.env.MEMBERSHIP || "open").toLowerCase() === "invite" ? "invite" : "open"
}

/** 32 random bytes, URL-safe. Only its SHA-256 is stored, so a database leak does not leak working links. */
export function newToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString("base64url")
  return { token, hash: hashToken(token) }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export const isTokenShaped = (t: string) => /^[A-Za-z0-9_-]{40,64}$/.test(t)

/** Hours an emailed resource link stays valid, and how many downloads it allows. */
export function grantPolicy(): { hours: number; maxUses: number } {
  const hours = Number.parseInt(process.env.ACCESS_LINK_HOURS || "", 10)
  const uses = Number.parseInt(process.env.ACCESS_LINK_DOWNLOADS || "", 10)
  return {
    hours: Number.isFinite(hours) && hours >= 1 && hours <= 24 * 90 ? hours : 72,
    maxUses: Number.isFinite(uses) && uses >= 1 && uses <= 1000 ? uses : 10,
  }
}

export type GrantState = { ok: true } | { ok: false; reason: string; status: number }

export function grantState(g: { uses: number; max_uses: number; expires_at: string | Date }, now = new Date()): GrantState {
  if (new Date(g.expires_at) <= now) return { ok: false, reason: "This link has expired. Request the resource again to get a fresh one.", status: 410 }
  if (g.uses >= g.max_uses) return { ok: false, reason: "This link has been used up. Request the resource again to get a fresh one.", status: 429 }
  return { ok: true }
}

export const LEVEL_LABEL: Record<AccessLevel, string> = {
  public: "Free download",
  email: "Free with email",
  member: "Members",
  vip: "VIP members",
}
