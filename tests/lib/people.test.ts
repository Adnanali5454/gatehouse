import { describe, expect, it } from "vitest"
import { csvCell, normalizeEmail, parseCsv, parsePeopleCsv } from "@/lib/people"

describe("parseCsv", () => {
  it("handles quotes, doubled quotes, commas and newlines inside quotes, CRLF and a BOM", () => {
    const text = '﻿email,name\r\n"ada@example.com","Lovelace, Ada"\r\nbob@example.com,"Bob ""the builder"""\n"c@example.com","line one\nline two"\n'
    expect(parseCsv(text)).toEqual([
      ["email", "name"],
      ["ada@example.com", "Lovelace, Ada"],
      ["bob@example.com", 'Bob "the builder"'],
      ["c@example.com", "line one\nline two"],
    ])
  })

  it("drops blank lines and keeps a final line without a newline", () => {
    expect(parseCsv("a,b\n\n1,2")).toEqual([["a", "b"], ["1", "2"]])
    expect(parseCsv("")).toEqual([])
  })
})

describe("parsePeopleCsv", () => {
  it("reads email, name, tier and consent in any column order and case", () => {
    const { rows, skipped } = parsePeopleCsv("Tier,Consent,EMAIL,Name\nvip,yes,ADA@Example.com, Ada \n,no,bob@example.com,\nmember,1,cy@example.com,Cy")
    expect(skipped).toEqual([])
    expect(rows).toEqual([
      { email: "ada@example.com", name: "Ada", tier: "vip", consent: true },
      { email: "bob@example.com", name: null, tier: null, consent: false },
      { email: "cy@example.com", name: "Cy", tier: "member", consent: true },
    ])
  })

  it("skips invalid and duplicate addresses and reports their row numbers", () => {
    const { rows, skipped } = parsePeopleCsv("email\nada@example.com\nnot-an-email\nADA@example.com\nbob@example.com")
    expect(rows.map((r) => r.email)).toEqual(["ada@example.com", "bob@example.com"])
    expect(skipped).toEqual([3, 4])
  })

  it("ignores unknown tiers rather than guessing", () => {
    expect(parsePeopleCsv("email,tier\nada@example.com,admin").rows[0].tier).toBeNull()
  })

  it("returns nothing when there is no email column", () => {
    const r = parsePeopleCsv("name\nAda")
    expect(r.rows).toEqual([])
    expect(r.skipped.length).toBe(2)
  })
})

describe("csvCell", () => {
  it("quotes when needed and neutralises spreadsheet formulas", () => {
    expect(csvCell("plain")).toBe("plain")
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"')
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"")
    expect(csvCell("+1")).toBe("'+1")
    expect(csvCell("-2")).toBe("'-2")
    expect(csvCell("@cmd")).toBe("'@cmd")
    expect(csvCell(null)).toBe("")
    expect(csvCell(true)).toBe("true")
    expect(csvCell(new Date("2026-01-02T03:04:05Z"))).toBe("2026-01-02T03:04:05.000Z")
  })

  it("normalises emails to trimmed lower case", () => {
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com")
  })
})
