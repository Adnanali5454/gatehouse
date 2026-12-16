import { cookies } from "next/headers"
import { hashToken, isTokenShaped, membershipMode, newToken, tierAfterSignIn, type Tier } from "@/lib/access"
import { sql } from "@/lib/db"
import { renderSignInEmail, signInUrl } from "@/lib/emails"
import { isMailConfigured, sendMail } from "@/lib/mailer"
import { findPerson, upsertPerson, type Person } from "@/lib/people"
import { sendWebhook } from "@/lib/webhooks"

/**
 * Passwordless member sign-in.
 *
 * 1. The visitor enters an email on /portal/login. If they may sign in, a single-use link valid for
 *    SIGN_IN_MINUTES is emailed. The answer is the same either way, so the form cannot be used to
 *    find out who is a member.
 * 2. The link opens /portal/verify, which shows a button. Pressing it POSTs the token. A plain GET
 *    never signs anyone in, so email security scanners that open links cannot burn the token.
 * 3. A verified token becomes a session: a random cookie value whose SHA-256 is stored, valid for
 *    SESSION_DAYS. Blocking a person deletes their sessions at once.
 */

export const MEMBER_COOKIE = "member_session"
export const SIGN_IN_MINUTES = 15
export const SESSION_DAYS = 30

export const memberCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DAYS * 24 * 60 * 60,
}

export type SignInOutcome = "sent" | "not_allowed" | "blocked"

/** Decide whether this email may sign in and, when it may, email a link. Never tells the caller which. */
export async function startSignIn(email: string): Promise<{ outcome: SignInOutcome; token?: string }> {
  const mode = membershipMode()
  let person = await findPerson(email)
  if (person?.blocked) return { outcome: "blocked" }
  if (!person) {
    if (mode === "invite") return { outcome: "not_allowed" }
    person = (await upsertPerson({ email, source: "sign_in" })).person
  }
  if (!tierAfterSignIn(person.tier, mode)) return { outcome: "not_allowed" }

  const { token, hash } = newToken()
  await sql`
    INSERT INTO sign_in_links (token_hash, person_id, expires_at)
    VALUES (${hash}, ${person.id}, NOW() + make_interval(mins => ${SIGN_IN_MINUTES}))`
  const mail = renderSignInEmail({ token, minutes: SIGN_IN_MINUTES })
  try {
    await sendMail({ to: person.email, ...mail })
  } catch (err) {
    console.error("[sign-in] email failed:", err instanceof Error ? err.message : err)
  }
  if (!isMailConfigured() && process.env.NODE_ENV !== "production") console.log(`[sign-in] dev link: ${signInUrl(token)}`)
  return { outcome: "sent", token }
}

/**
 * Redeem a sign-in token. The UPDATE claims it atomically, so two clicks cannot both succeed.
 * Returns the new session token, or null when the link is unknown, used, expired or no longer allowed.
 */
export async function completeSignIn(token: string): Promise<{ sessionToken: string; person: Person } | null> {
  if (!isTokenShaped(token)) return null
  const claimed = await sql`
    UPDATE sign_in_links SET used_at = NOW()
    WHERE token_hash = ${hashToken(token)} AND used_at IS NULL AND expires_at > NOW()
    RETURNING person_id`
  if (!claimed[0]) return null

  const rows = await sql`SELECT * FROM people WHERE id = ${claimed[0].person_id}`
  const person: Person | undefined = rows[0]
  if (!person || person.blocked) return null
  const tier = tierAfterSignIn(person.tier, membershipMode())
  if (!tier) return null

  const updated = await sql`
    UPDATE people SET tier = ${tier}, last_sign_in_at = NOW() WHERE id = ${person.id} RETURNING *`
  const session = newToken()
  await sql`
    INSERT INTO member_sessions (token_hash, person_id, expires_at)
    VALUES (${session.hash}, ${person.id}, NOW() + make_interval(days => ${SESSION_DAYS}))`
  void sendWebhook("member.signed_in", { email: person.email, name: person.name, tier })
  return { sessionToken: session.token, person: updated[0] }
}

/** The person behind a session token, or null. Touches last_seen_at at most once an hour. */
export async function memberFromToken(token: string | undefined | null): Promise<Person | null> {
  if (!token || !isTokenShaped(token)) return null
  const hash = hashToken(token)
  const rows = await sql`
    SELECT p.*, s.last_seen_at AS session_seen FROM member_sessions s JOIN people p ON p.id = s.person_id
    WHERE s.token_hash = ${hash} AND s.expires_at > NOW() AND p.blocked = false`
  if (!rows[0]) return null
  const { session_seen, ...person } = rows[0]
  if (Date.now() - new Date(session_seen).getTime() > 60 * 60 * 1000) {
    await sql`UPDATE member_sessions SET last_seen_at = NOW() WHERE token_hash = ${hash}`
  }
  if (person.tier !== "member" && person.tier !== "vip") return null
  return person as Person
}

/** The signed-in member for this request (from the cookie), or null. */
export async function currentMember(): Promise<Person | null> {
  const jar = await cookies()
  return memberFromToken(jar.get(MEMBER_COOKIE)?.value)
}

export async function endSession(token: string | undefined | null): Promise<void> {
  if (!token || !isTokenShaped(token)) return
  await sql`DELETE FROM member_sessions WHERE token_hash = ${hashToken(token)}`
}

/** Delete expired sign-in links and sessions. Run from the cron route. */
export async function purgeExpired(): Promise<{ links: number; sessions: number; grants: number }> {
  const links = await sql`DELETE FROM sign_in_links WHERE expires_at < NOW() - INTERVAL '1 day' RETURNING 1`
  const sessions = await sql`DELETE FROM member_sessions WHERE expires_at < NOW() RETURNING 1`
  const grants = await sql`DELETE FROM access_grants WHERE expires_at < NOW() - INTERVAL '30 days' RETURNING 1`
  return { links: links.length, sessions: sessions.length, grants: grants.length }
}

export const viewerOf = (p: Person | null): { tier: Tier | null; blocked?: boolean } | null => (p ? { tier: p.tier, blocked: p.blocked } : null)
