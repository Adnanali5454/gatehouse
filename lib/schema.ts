import { sql } from "@/lib/db"

/** Idempotent schema. Every statement must be safe to run on every boot. */
export async function initializeSchema(): Promise<void> {
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`

  await sql`
    CREATE TABLE IF NOT EXISTS resources (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      tags TEXT[] NOT NULL DEFAULT '{}',
      thumbnail_url TEXT,
      access TEXT NOT NULL DEFAULT 'email' CHECK (access IN ('public', 'email', 'member', 'vip')),
      delivery TEXT NOT NULL DEFAULT 'file' CHECK (delivery IN ('file', 'url')),
      external_url TEXT,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
      featured BOOLEAN NOT NULL DEFAULT false,
      sort_order INTEGER NOT NULL DEFAULT 0,
      request_count INTEGER NOT NULL DEFAULT 0,
      download_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  await sql`CREATE INDEX IF NOT EXISTS resources_status_idx ON resources (status, sort_order)`

  await sql`
    CREATE TABLE IF NOT EXISTS resource_files (
      resource_id UUID PRIMARY KEY REFERENCES resources(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      data BYTEA NOT NULL,
      uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS kits (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      thumbnail_url TEXT,
      access TEXT NOT NULL DEFAULT 'email' CHECK (access IN ('public', 'email', 'member', 'vip')),
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      request_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  await sql`
    CREATE TABLE IF NOT EXISTS kit_items (
      kit_id UUID NOT NULL REFERENCES kits(id) ON DELETE CASCADE,
      resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      position INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (kit_id, resource_id)
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS people (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT NOT NULL,
      name TEXT,
      tier TEXT NOT NULL DEFAULT 'lead' CHECK (tier IN ('lead', 'member', 'vip')),
      blocked BOOLEAN NOT NULL DEFAULT false,
      marketing_consent BOOLEAN NOT NULL DEFAULT false,
      source TEXT NOT NULL DEFAULT 'request',
      notes TEXT NOT NULL DEFAULT '',
      request_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_request_at TIMESTAMPTZ,
      last_sign_in_at TIMESTAMPTZ
    )`
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS people_email_idx ON people (lower(email))`
  await sql`CREATE INDEX IF NOT EXISTS people_tier_idx ON people (tier, created_at DESC)`

  // One emailed link per request: grants a person access to one resource or one kit for a while.
  await sql`
    CREATE TABLE IF NOT EXISTS access_grants (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      token_hash TEXT NOT NULL UNIQUE,
      person_id UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
      resource_id UUID REFERENCES resources(id) ON DELETE CASCADE,
      kit_id UUID REFERENCES kits(id) ON DELETE CASCADE,
      uses INTEGER NOT NULL DEFAULT 0,
      max_uses INTEGER NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK ((resource_id IS NULL) <> (kit_id IS NULL))
    )`
  await sql`CREATE INDEX IF NOT EXISTS access_grants_person_idx ON access_grants (person_id, created_at DESC)`

  await sql`
    CREATE TABLE IF NOT EXISTS download_events (
      id BIGSERIAL PRIMARY KEY,
      resource_id UUID REFERENCES resources(id) ON DELETE SET NULL,
      person_id UUID REFERENCES people(id) ON DELETE SET NULL,
      via TEXT NOT NULL CHECK (via IN ('public', 'link', 'member')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  await sql`CREATE INDEX IF NOT EXISTS download_events_created_idx ON download_events (created_at DESC)`

  await sql`
    CREATE TABLE IF NOT EXISTS sign_in_links (
      token_hash TEXT PRIMARY KEY,
      person_id UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  await sql`CREATE INDEX IF NOT EXISTS sign_in_links_person_idx ON sign_in_links (person_id, created_at DESC)`

  await sql`
    CREATE TABLE IF NOT EXISTS member_sessions (
      token_hash TEXT PRIMARY KEY,
      person_id UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS posts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      access TEXT NOT NULL DEFAULT 'member' CHECK (access IN ('member', 'vip')),
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      pinned BOOLEAN NOT NULL DEFAULT false,
      published_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
}
