/**
 * Couche persistance Neon (serveur uniquement).
 *
 * Tolérance locale : si DATABASE_URL est absent, `hasDb()` renvoie false et les
 * routes API dégradent proprement (jeu de findings vide) au lieu de planter.
 * Le moteur de détection et les tests ne dépendent PAS de la base.
 */
import { neon } from "@neondatabase/serverless"
import type { Finding } from "@/lib/types"

const url = process.env.DATABASE_URL || ""

/** Une base est-elle configurée ? */
export function hasDb(): boolean {
  return url.length > 0
}

export const sql = hasDb() ? neon(url) : null

let ready: Promise<void> | null = null

/** Crée les tables si besoin (une seule fois par instance). Voir db/schema.sql. */
export function initDb(): Promise<void> {
  if (!sql) return Promise.resolve()
  if (!ready) {
    ready = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS findings (
        id            SERIAL PRIMARY KEY,
        source        TEXT NOT NULL,
        source_url    TEXT NOT NULL,
        rule_id       TEXT NOT NULL,
        rule_name     TEXT NOT NULL,
        severity      TEXT NOT NULL,
        secret_masked TEXT NOT NULL,
        secret_hash   TEXT NOT NULL,
        entropy       REAL NOT NULL DEFAULT 0,
        confidence    REAL NOT NULL DEFAULT 0,
        snippet       TEXT,
        dedup_key     TEXT NOT NULL UNIQUE,
        tlp           TEXT NOT NULL DEFAULT 'AMBER',
        mitre         JSONB NOT NULL DEFAULT '[]',
        tags          JSONB NOT NULL DEFAULT '[]',
        meta          JSONB NOT NULL DEFAULT '{}',
        status        TEXT NOT NULL DEFAULT 'new',
        first_seen    TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_seen     TIMESTAMPTZ NOT NULL DEFAULT now()
      )`
      // Migrations idempotentes (si la table existait déjà sans ces colonnes).
      await sql`ALTER TABLE findings ADD COLUMN IF NOT EXISTS tlp  TEXT NOT NULL DEFAULT 'AMBER'`
      await sql`ALTER TABLE findings ADD COLUMN IF NOT EXISTS mitre JSONB NOT NULL DEFAULT '[]'`
      await sql`ALTER TABLE findings ADD COLUMN IF NOT EXISTS tags  JSONB NOT NULL DEFAULT '[]'`
      await sql`CREATE INDEX IF NOT EXISTS findings_severity_idx   ON findings (severity)`
      await sql`CREATE INDEX IF NOT EXISTS findings_confidence_idx ON findings (confidence DESC)`
      await sql`CREATE INDEX IF NOT EXISTS findings_source_idx     ON findings (source)`
      await sql`CREATE INDEX IF NOT EXISTS findings_last_seen_idx  ON findings (last_seen DESC)`
      await sql`CREATE TABLE IF NOT EXISTS scans (
        id            SERIAL PRIMARY KEY,
        source        TEXT NOT NULL,
        query         TEXT,
        items_scanned INT NOT NULL DEFAULT 0,
        findings_new  INT NOT NULL DEFAULT 0,
        status        TEXT NOT NULL DEFAULT 'running',
        error         TEXT,
        started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
        finished_at   TIMESTAMPTZ
      )`
      await sql`CREATE TABLE IF NOT EXISTS assets (
        id         SERIAL PRIMARY KEY,
        kind       TEXT NOT NULL,
        value      TEXT NOT NULL,
        enabled    BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (kind, value)
      )`
    })()
  }
  return ready
}

/**
 * Insère (ou rafraîchit) une liste de findings, dédupliqués par dedup_key.
 * @returns nombre de findings NOUVEAUX (non déjà présents).
 */
export async function saveFindings(findings: Finding[]): Promise<number> {
  if (!sql || findings.length === 0) return 0
  await initDb()
  let created = 0
  for (const f of findings) {
    const rows = (await sql`
      INSERT INTO findings
        (source, source_url, rule_id, rule_name, severity, secret_masked,
         secret_hash, entropy, confidence, snippet, dedup_key, tlp, mitre, tags, meta)
      VALUES
        (${f.source}, ${f.sourceUrl}, ${f.ruleId}, ${f.ruleName}, ${f.severity},
         ${f.secretMasked}, ${f.secretHash}, ${f.entropy}, ${f.confidence},
         ${f.snippet}, ${f.dedupKey}, ${f.tlp},
         ${JSON.stringify(f.mitre ?? [])}::jsonb, ${JSON.stringify(f.tags ?? [])}::jsonb,
         ${JSON.stringify(f.meta ?? {})}::jsonb)
      ON CONFLICT (dedup_key) DO UPDATE
        SET last_seen = now(), confidence = EXCLUDED.confidence
      RETURNING (xmax = 0) AS inserted
    `) as { inserted: boolean }[]
    if (rows[0]?.inserted) created++
  }
  return created
}

export interface FindingRow {
  id: number
  source: string
  source_url: string
  rule_id: string
  rule_name: string
  severity: string
  secret_masked: string
  secret_hash: string
  entropy: number
  confidence: number
  snippet: string | null
  tlp: string
  mitre: { id: string; name: string; url: string }[]
  tags: string[]
  status: string
  first_seen: string
  last_seen: string
}

/** Liste les findings les plus récents/confiants, avec filtres simples. */
export async function listFindings(opts: {
  severity?: string
  minConfidence?: number
  limit?: number
} = {}): Promise<FindingRow[]> {
  if (!sql) return []
  await initDb()
  const limit = Math.min(opts.limit ?? 100, 500)
  const minC = opts.minConfidence ?? 0
  const sev = opts.severity ?? null
  const rows = (await sql`
    SELECT id, source, source_url, rule_id, rule_name, severity, secret_masked,
           secret_hash, entropy, confidence, snippet, tlp, mitre, tags, status,
           first_seen, last_seen
    FROM findings
    WHERE confidence >= ${minC}
      AND (${sev}::text IS NULL OR severity = ${sev})
    ORDER BY confidence DESC, last_seen DESC
    LIMIT ${limit}
  `) as FindingRow[]
  return rows
}

/** Met à jour le statut de triage d'un finding. */
export async function updateFindingStatus(id: number, status: string): Promise<boolean> {
  if (!sql) return false
  await initDb()
  const allowed = ["new", "triaged", "false_positive", "resolved"]
  if (!allowed.includes(status)) return false
  await sql`UPDATE findings SET status = ${status} WHERE id = ${id}`
  return true
}

export interface AssetRow {
  id: number
  kind: string
  value: string
  enabled: boolean
  created_at: string
}

/** Liste les assets surveillés (périmètre). */
export async function listAssets(): Promise<AssetRow[]> {
  if (!sql) return []
  await initDb()
  return (await sql`
    SELECT id, kind, value, enabled, created_at FROM assets ORDER BY created_at DESC
  `) as AssetRow[]
}

/** Ajoute un asset au périmètre (idempotent). */
export async function addAsset(kind: string, value: string): Promise<AssetRow | null> {
  if (!sql) return null
  await initDb()
  const rows = (await sql`
    INSERT INTO assets (kind, value) VALUES (${kind}, ${value})
    ON CONFLICT (kind, value) DO UPDATE SET enabled = true
    RETURNING id, kind, value, enabled, created_at
  `) as AssetRow[]
  return rows[0] ?? null
}

/** Supprime un asset du périmètre. */
export async function deleteAsset(id: number): Promise<boolean> {
  if (!sql) return false
  await initDb()
  await sql`DELETE FROM assets WHERE id = ${id}`
  return true
}

/** Statistiques agrégées pour le dashboard. */
export async function findingStats(): Promise<{
  total: number
  bySeverity: Record<string, number>
}> {
  if (!sql) return { total: 0, bySeverity: {} }
  await initDb()
  const rows = (await sql`
    SELECT severity, COUNT(*)::int AS n FROM findings GROUP BY severity
  `) as { severity: string; n: number }[]
  const bySeverity: Record<string, number> = {}
  let total = 0
  for (const r of rows) {
    bySeverity[r.severity] = r.n
    total += r.n
  }
  return { total, bySeverity }
}
