import { sql } from "@/lib/db"

/** Numbers for the admin overview. */
export async function overview(days = 30) {
  const [people] = await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE tier = 'lead')::int AS leads,
      COUNT(*) FILTER (WHERE tier = 'member')::int AS members,
      COUNT(*) FILTER (WHERE tier = 'vip')::int AS vips,
      COUNT(*) FILTER (WHERE created_at > NOW() - make_interval(days => ${days}))::int AS new_people,
      COUNT(*) FILTER (WHERE marketing_consent)::int AS consented
    FROM people`
  const [grants] = await sql`SELECT COUNT(*)::int AS requests FROM access_grants WHERE created_at > NOW() - make_interval(days => ${days})`
  const [downloads] = await sql`
    SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE via = 'public')::int AS public,
      COUNT(*) FILTER (WHERE via = 'link')::int AS link,
      COUNT(*) FILTER (WHERE via = 'member')::int AS member
    FROM download_events WHERE created_at > NOW() - make_interval(days => ${days})`
  const [members] = await sql`SELECT COUNT(DISTINCT person_id)::int AS active FROM member_sessions WHERE last_seen_at > NOW() - make_interval(days => ${days})`
  const top = await sql`
    SELECT r.id, r.title, r.slug, r.access, COUNT(d.id)::int AS downloads, r.request_count
    FROM resources r LEFT JOIN download_events d ON d.resource_id = r.id AND d.created_at > NOW() - make_interval(days => ${days})
    GROUP BY r.id ORDER BY COUNT(d.id) DESC, r.request_count DESC, r.title LIMIT 5`
  const daily = await sql`
    SELECT to_char(day, 'YYYY-MM-DD') AS day,
      (SELECT COUNT(*)::int FROM access_grants g WHERE g.created_at >= day AND g.created_at < day + INTERVAL '1 day') AS requests,
      (SELECT COUNT(*)::int FROM download_events d WHERE d.created_at >= day AND d.created_at < day + INTERVAL '1 day') AS downloads
    FROM generate_series(date_trunc('day', NOW()) - make_interval(days => ${days - 1}), date_trunc('day', NOW()), INTERVAL '1 day') AS day
    ORDER BY day`
  return { days, people, requests: grants.requests, downloads, active_members: members.active, top, daily }
}

/** Download log, newest first. */
export async function downloadLog(opts: { limit?: number; offset?: number; via?: string } = {}) {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200)
  const offset = Math.max(opts.offset ?? 0, 0)
  const via = opts.via && ["public", "link", "member"].includes(opts.via) ? opts.via : null
  const rows = await sql`
    SELECT d.id, d.via, d.created_at, r.title AS resource_title, r.slug AS resource_slug, p.id AS person_id, p.email, p.name
    FROM download_events d LEFT JOIN resources r ON r.id = d.resource_id LEFT JOIN people p ON p.id = d.person_id
    WHERE (${via}::text IS NULL OR d.via = ${via})
    ORDER BY d.created_at DESC, d.id DESC LIMIT ${limit} OFFSET ${offset}`
  const [{ total }] = await sql`SELECT COUNT(*)::int AS total FROM download_events WHERE (${via}::text IS NULL OR via = ${via})`
  return { rows, total, limit, offset }
}
