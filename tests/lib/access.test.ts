import { afterEach, describe, expect, it, vi } from "vitest"
import { ACCESS_LEVELS, canRead, decide, grantPolicy, grantState, hashToken, isTokenShaped, membershipMode, newToken, tierAfterSignIn, type Tier } from "@/lib/access"

afterEach(() => vi.unstubAllEnvs())

describe("decide", () => {
  const anon = null
  const lead = { tier: "lead" as Tier }
  const member = { tier: "member" as Tier }
  const vip = { tier: "vip" as Tier }

  it("public items download for everyone, even blocked people", () => {
    for (const v of [anon, lead, member, vip, { tier: "member" as Tier, blocked: true }]) expect(decide("public", v)).toEqual({ kind: "download" })
  })

  it("email items ask anonymous visitors and leads for an email, and let members straight through", () => {
    expect(decide("email", anon)).toEqual({ kind: "ask_email" })
    expect(decide("email", lead)).toEqual({ kind: "ask_email" })
    expect(decide("email", member)).toEqual({ kind: "download" })
    expect(decide("email", vip)).toEqual({ kind: "download" })
  })

  it("member items ask everyone below member to sign in", () => {
    expect(decide("member", anon)).toEqual({ kind: "sign_in", tier: "member" })
    expect(decide("member", lead)).toEqual({ kind: "sign_in", tier: "member" })
    expect(decide("member", member)).toEqual({ kind: "download" })
    expect(decide("member", vip)).toEqual({ kind: "download" })
  })

  it("vip items: sign in when signed out, upgrade when a plain member, download for VIPs", () => {
    expect(decide("vip", anon)).toEqual({ kind: "sign_in", tier: "vip" })
    expect(decide("vip", lead)).toEqual({ kind: "sign_in", tier: "vip" })
    expect(decide("vip", member)).toEqual({ kind: "upgrade", tier: "vip" })
    expect(decide("vip", vip)).toEqual({ kind: "download" })
  })

  it("blocked people get nothing gated, whatever their tier", () => {
    for (const level of ACCESS_LEVELS.filter((l) => l !== "public")) expect(decide(level, { tier: "vip", blocked: true })).toEqual({ kind: "blocked" })
  })
})

describe("canRead", () => {
  it("members read member posts, only VIPs read VIP posts, leads and visitors read nothing", () => {
    expect(canRead("member", "member")).toBe(true)
    expect(canRead("member", "vip")).toBe(true)
    expect(canRead("vip", "member")).toBe(false)
    expect(canRead("vip", "vip")).toBe(true)
    expect(canRead("member", "lead")).toBe(false)
    expect(canRead("member", null)).toBe(false)
  })
})

describe("membership", () => {
  it("open mode turns a lead (or a stranger) into a member and never lowers a tier", () => {
    expect(tierAfterSignIn("lead", "open")).toBe("member")
    expect(tierAfterSignIn(null, "open")).toBe("member")
    expect(tierAfterSignIn("vip", "open")).toBe("vip")
  })

  it("invite mode only lets existing members and VIPs in", () => {
    expect(tierAfterSignIn("lead", "invite")).toBeNull()
    expect(tierAfterSignIn(null, "invite")).toBeNull()
    expect(tierAfterSignIn("member", "invite")).toBe("member")
    expect(tierAfterSignIn("vip", "invite")).toBe("vip")
  })

  it("reads MEMBERSHIP, defaulting to open", () => {
    vi.stubEnv("MEMBERSHIP", "")
    expect(membershipMode()).toBe("open")
    vi.stubEnv("MEMBERSHIP", "Invite")
    expect(membershipMode()).toBe("invite")
    vi.stubEnv("MEMBERSHIP", "anything-else")
    expect(membershipMode()).toBe("open")
  })
})

describe("tokens", () => {
  it("are URL safe, random, and stored only as a SHA-256", () => {
    const a = newToken()
    const b = newToken()
    expect(a.token).not.toBe(b.token)
    expect(isTokenShaped(a.token)).toBe(true)
    expect(a.hash).toBe(hashToken(a.token))
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(a.hash).not.toContain(a.token)
  })

  it("rejects anything that is not token shaped", () => {
    for (const bad of ["", "short", "a".repeat(39), "a".repeat(65), "has space".padEnd(43, "x"), "../../etc/passwd".padEnd(43, "x"), "a+b/c=".padEnd(43, "x")]) {
      expect(isTokenShaped(bad)).toBe(false)
    }
  })
})

describe("grant policy and state", () => {
  it("defaults to 72 hours and 10 downloads, and ignores silly values", () => {
    vi.stubEnv("ACCESS_LINK_HOURS", "")
    vi.stubEnv("ACCESS_LINK_DOWNLOADS", "")
    expect(grantPolicy()).toEqual({ hours: 72, maxUses: 10 })
    vi.stubEnv("ACCESS_LINK_HOURS", "0")
    vi.stubEnv("ACCESS_LINK_DOWNLOADS", "-3")
    expect(grantPolicy()).toEqual({ hours: 72, maxUses: 10 })
    vi.stubEnv("ACCESS_LINK_HOURS", "99999")
    vi.stubEnv("ACCESS_LINK_DOWNLOADS", "abc")
    expect(grantPolicy()).toEqual({ hours: 72, maxUses: 10 })
    vi.stubEnv("ACCESS_LINK_HOURS", "24")
    vi.stubEnv("ACCESS_LINK_DOWNLOADS", "3")
    expect(grantPolicy()).toEqual({ hours: 24, maxUses: 3 })
  })

  it("is open until it expires or runs out", () => {
    const now = new Date("2026-01-10T12:00:00Z")
    expect(grantState({ uses: 0, max_uses: 3, expires_at: "2026-01-11T00:00:00Z" }, now)).toEqual({ ok: true })
    expect(grantState({ uses: 3, max_uses: 3, expires_at: "2026-01-11T00:00:00Z" }, now)).toMatchObject({ ok: false, status: 429 })
    expect(grantState({ uses: 0, max_uses: 3, expires_at: "2026-01-10T12:00:00Z" }, now)).toMatchObject({ ok: false, status: 410 })
    expect(grantState({ uses: 9, max_uses: 3, expires_at: "2026-01-09T00:00:00Z" }, now)).toMatchObject({ status: 410 })
  })
})
