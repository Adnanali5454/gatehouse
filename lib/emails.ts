import { siteName, siteUrl } from "@/lib/site"
import { escapeHtml } from "@/lib/utils"

const ACCENT = () => (/^#[0-9a-f]{6}$/i.test(process.env.NEXT_PUBLIC_ACCENT_COLOR || "") ? process.env.NEXT_PUBLIC_ACCENT_COLOR! : "#0f766e")

function layout(title: string, body: string): string {
  const brand = escapeHtml(siteName())
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;border:1px solid #e4e4e7">
<tr><td style="padding:28px 32px 8px;font-size:13px;color:#71717a;letter-spacing:.04em;text-transform:uppercase">${brand}</td></tr>
<tr><td style="padding:0 32px 8px"><h1 style="margin:0;font-size:22px">${escapeHtml(title)}</h1></td></tr>
${body}
</table>
<p style="font-size:12px;color:#a1a1aa;margin:16px 0 0">Sent by ${brand} · <a href="${escapeHtml(siteUrl())}" style="color:#a1a1aa">${escapeHtml(siteUrl().replace(/^https?:\/\//, ""))}</a></p>
</td></tr></table></body></html>`
}

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:${ACCENT()};color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(label)}</a>`
}

const para = (html: string) => `<tr><td style="padding:4px 32px 12px;font-size:15px;line-height:1.6">${html}</td></tr>`
const small = (text: string) => `<tr><td style="padding:0 32px 28px;font-size:12px;color:#71717a;line-height:1.5">${escapeHtml(text)}</td></tr>`

export interface Rendered { subject: string; html: string; text: string }

export function accessUrl(token: string): string {
  return `${siteUrl()}/access/${encodeURIComponent(token)}`
}

export function renderAccessEmail(d: { name: string | null; title: string; kind: "resource" | "kit"; token: string; hours: number; maxUses: number }): Rendered {
  const link = accessUrl(d.token)
  const hi = d.name ? `Hi ${d.name},` : "Hi,"
  const what = d.kind === "kit" ? "the kit" : ""
  const validity = `The link works for ${d.hours} hours and up to ${d.maxUses} downloads. If it runs out, request it again on the site.`
  return {
    subject: `Your copy of ${d.title}`,
    html: layout(
      d.title,
      `${para(`${escapeHtml(hi)} here is ${escapeHtml(what ? `${what} you asked for` : "what you asked for")}.`)}
<tr><td style="padding:8px 32px 16px">${button(link, d.kind === "kit" ? "Open the kit" : "Get it now")}</td></tr>
${small(`${validity} If you did not ask for this, you can ignore this email.`)}`,
    ),
    text: `${hi} here is what you asked for: ${d.title}\n\n${link}\n\n${validity}\nIf you did not ask for this, you can ignore this email.`,
  }
}

export function signInUrl(token: string): string {
  return `${siteUrl()}/portal/verify?token=${encodeURIComponent(token)}`
}

export function renderSignInEmail(d: { token: string; minutes: number }): Rendered {
  const link = signInUrl(d.token)
  return {
    subject: `Your sign-in link for ${siteName()}`,
    html: layout(
      "Sign in",
      `${para("Use the button below to sign in to the member area.")}
<tr><td style="padding:8px 32px 16px">${button(link, "Sign in")}</td></tr>
${small(`The link works once and expires in ${d.minutes} minutes. If you did not try to sign in, you can ignore this email.`)}`,
    ),
    text: `Sign in to ${siteName()}:\n\n${link}\n\nThe link works once and expires in ${d.minutes} minutes. If you did not try to sign in, you can ignore this email.`,
  }
}
