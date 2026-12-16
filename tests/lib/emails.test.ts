import { afterEach, describe, expect, it, vi } from "vitest"
import { accessUrl, renderAccessEmail, renderSignInEmail, signInUrl } from "@/lib/emails"
import { contentDisposition } from "@/lib/deliver"
import { safeNext } from "@/components/site/sign-in-form"

afterEach(() => vi.unstubAllEnvs())

describe("emails", () => {
  it("links point at the public origin without a doubled slash", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://library.example/")
    expect(accessUrl("tok")).toBe("https://library.example/access/tok")
    expect(signInUrl("a b")).toBe("https://library.example/portal/verify?token=a%20b")
  })

  it("access email escapes the title and states the limits", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://library.example")
    const m = renderAccessEmail({ name: "<Ada>", title: 'Guide "<script>"', kind: "resource", token: "T0K", hours: 48, maxUses: 5 })
    expect(m.subject).toBe('Your copy of Guide "<script>"')
    expect(m.html).not.toContain("<script>")
    expect(m.html).toContain("&lt;Ada&gt;")
    expect(m.html).toContain("https://library.example/access/T0K")
    expect(m.text).toContain("48 hours")
    expect(m.text).toContain("5 downloads")
  })

  it("kit emails use the kit wording", () => {
    const m = renderAccessEmail({ name: null, title: "Starter kit", kind: "kit", token: "t", hours: 72, maxUses: 10 })
    expect(m.html).toContain("Open the kit")
    expect(m.text.startsWith("Hi,")).toBe(true)
  })

  it("sign-in email carries the link and its lifetime", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://library.example")
    const m = renderSignInEmail({ token: "abc", minutes: 15 })
    expect(m.text).toContain("https://library.example/portal/verify?token=abc")
    expect(m.text).toContain("15 minutes")
  })

  it("falls back to the default accent for anything that is not a hex colour", () => {
    vi.stubEnv("NEXT_PUBLIC_ACCENT_COLOR", "red;background:url(x)")
    expect(renderSignInEmail({ token: "t", minutes: 15 }).html).toContain("#0f766e")
  })
})

describe("downloads", () => {
  it("content disposition keeps the UTF-8 name and gives a safe ASCII fallback", () => {
    expect(contentDisposition("Guide.pdf")).toBe(`attachment; filename="Guide.pdf"; filename*=UTF-8''Guide.pdf`)
    const h = contentDisposition('Ré"sumé\\.pdf')
    expect(h).toContain('filename="R__sum__.pdf"')
    expect(h).toContain("filename*=UTF-8''R%C3%A9%22sum%C3%A9%5C.pdf")
    expect(contentDisposition("a\r\nSet-Cookie: x.pdf")).not.toMatch(/[\r\n]/)
  })
})

describe("redirect after sign-in", () => {
  it("only follows same-site paths", () => {
    expect(safeNext("/library/x")).toBe("/library/x")
    for (const bad of [null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"]) expect(safeNext(bad as any)).toBe("/portal")
  })
})
