export type AdminPerson = {
  id: string; email: string; name: string | null; tier: "lead" | "member" | "vip"; blocked: boolean; marketing_consent: boolean
  source: string; notes: string; request_count: number; created_at: string; last_request_at: string | null; last_sign_in_at: string | null
}
