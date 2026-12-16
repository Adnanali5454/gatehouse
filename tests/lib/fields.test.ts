import { describe, expect, it } from "vitest"
import { HttpUrl, Slug, slugify, Tags } from "@/lib/fields"
import { KitInput } from "@/lib/kits"
import { PostInput } from "@/lib/posts"
import { publicResource, ResourceInput, resourceIssues, type Resource } from "@/lib/resources"

describe("slugs", () => {
  it("slugify makes readable ASCII slugs", () => {
    expect(slugify("The Café Pricing Guide (2026)!")).toBe("the-cafe-pricing-guide-2026")
    expect(slugify("   ")).toBe("item")
    expect(slugify("a".repeat(150)).length).toBe(100)
    expect(slugify("x-".repeat(60))).not.toMatch(/-$/)
  })

  it("Slug accepts lower-case words with dashes only", () => {
    expect(Slug.parse(" Pricing-Guide ")).toBe("pricing-guide")
    for (const bad of ["-lead", "trail-", "two words", "under_score", "", "a/b"]) expect(Slug.safeParse(bad).success).toBe(false)
  })
})

describe("urls and tags", () => {
  it("only http and https URLs pass", () => {
    expect(HttpUrl.safeParse("https://example.com/a?b=c").success).toBe(true)
    for (const bad of ["javascript:alert(1)", "ftp://x", "//example.com", "https://has space.com", "data:text/html,hi"]) expect(HttpUrl.safeParse(bad).success).toBe(false)
  })

  it("tags are trimmed, lower-cased and de-duplicated", () => {
    expect(Tags.parse([" Pricing", "pricing", "Sales "])).toEqual(["pricing", "sales"])
    expect(Tags.safeParse(Array.from({ length: 21 }, (_, i) => `t${i}`)).success).toBe(false)
  })
})

describe("ResourceInput", () => {
  it("fills defaults and requires a URL for link resources", () => {
    const r = ResourceInput.parse({ title: "Guide", slug: "guide" })
    expect(r).toMatchObject({ access: "email", delivery: "file", status: "draft", tags: [], external_url: null, featured: false })
    expect(ResourceInput.safeParse({ title: "Guide", slug: "guide", delivery: "url" }).success).toBe(false)
    expect(ResourceInput.safeParse({ title: "Guide", slug: "guide", delivery: "url", external_url: "https://notion.so/x" }).success).toBe(true)
  })

  it("refuses unknown fields and bad access levels", () => {
    expect(ResourceInput.safeParse({ title: "G", slug: "g", download_count: 9 }).success).toBe(false)
    expect(ResourceInput.safeParse({ title: "G", slug: "g", access: "secret" }).success).toBe(false)
  })

  it("reports what stops delivery", () => {
    expect(resourceIssues({ delivery: "file", external_url: null }, false)).toHaveLength(1)
    expect(resourceIssues({ delivery: "file", external_url: null }, true)).toEqual([])
    expect(resourceIssues({ delivery: "url", external_url: null }, false)).toHaveLength(1)
    expect(resourceIssues({ delivery: "url", external_url: "https://x.example" }, false)).toEqual([])
  })

  it("the public view never exposes the gated URL or file contents", () => {
    const r = {
      id: "1", slug: "s", title: "T", summary: "", description: "secret body", category: "", tags: [], thumbnail_url: null, access: "email",
      delivery: "url", external_url: "https://private.example/doc", status: "published", featured: false, sort_order: 0, request_count: 3,
      download_count: 2, created_at: "", updated_at: "", file: null,
    } as Resource
    const json = JSON.stringify(publicResource(r))
    expect(json).not.toContain("private.example")
    expect(json).not.toContain("request_count")
  })
})

describe("KitInput and PostInput", () => {
  it("kits take up to 100 resource ids", () => {
    expect(KitInput.parse({ title: "K", slug: "k" }).resource_ids).toEqual([])
    expect(KitInput.safeParse({ title: "K", slug: "k", resource_ids: ["not-a-uuid"] }).success).toBe(false)
  })

  it("posts are for members or VIPs only", () => {
    expect(PostInput.parse({ title: "P", slug: "p" })).toMatchObject({ access: "member", status: "draft", pinned: false })
    expect(PostInput.safeParse({ title: "P", slug: "p", access: "public" }).success).toBe(false)
  })
})
