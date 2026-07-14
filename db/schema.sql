-- =============================================================================
-- OCTUPUS CTI — Schéma Neon (Postgres). Référence canonique.
-- Le même schéma est appliqué au runtime par lib/db.ts (initDb).
-- Donnée sensible : on ne stocke JAMAIS un secret en clair, seulement son
-- masque (secret_masked) et son SHA-256 (secret_hash).
-- =============================================================================

-- Findings : secrets / fuites détectés.
CREATE TABLE IF NOT EXISTS findings (
  id            SERIAL PRIMARY KEY,
  source        TEXT NOT NULL,               -- ex. "github"
  source_url    TEXT NOT NULL,               -- URL publique d'origine
  rule_id       TEXT NOT NULL,               -- règle déclenchée ("entropy" si générique)
  rule_name     TEXT NOT NULL,
  severity      TEXT NOT NULL,               -- critical|high|medium|low|info
  secret_masked TEXT NOT NULL,               -- valeur masquée, jamais en clair
  secret_hash   TEXT NOT NULL,               -- SHA-256 (dédup/corrélation)
  entropy       REAL NOT NULL DEFAULT 0,
  confidence    REAL NOT NULL DEFAULT 0,     -- [0..1]
  snippet       TEXT,                        -- contexte, secret masqué
  dedup_key     TEXT NOT NULL UNIQUE,        -- clé de dédup stable
  tlp           TEXT NOT NULL DEFAULT 'AMBER', -- CLEAR|GREEN|AMBER|RED
  mitre         JSONB NOT NULL DEFAULT '[]', -- techniques MITRE ATT&CK
  tags          JSONB NOT NULL DEFAULT '[]',
  meta          JSONB NOT NULL DEFAULT '{}',
  status        TEXT NOT NULL DEFAULT 'new', -- new|triaged|false_positive|resolved
  first_seen    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS findings_severity_idx   ON findings (severity);
CREATE INDEX IF NOT EXISTS findings_confidence_idx ON findings (confidence DESC);
CREATE INDEX IF NOT EXISTS findings_source_idx     ON findings (source);
CREATE INDEX IF NOT EXISTS findings_last_seen_idx  ON findings (last_seen DESC);

-- Scans : historique des exécutions de collecte.
CREATE TABLE IF NOT EXISTS scans (
  id            SERIAL PRIMARY KEY,
  source        TEXT NOT NULL,
  query         TEXT,
  items_scanned INT NOT NULL DEFAULT 0,
  findings_new  INT NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'running',  -- running|done|error
  error         TEXT,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at   TIMESTAMPTZ
);

-- Assets : cibles surveillées (domaines, mots-clés, emails). Sprint 2 UI.
CREATE TABLE IF NOT EXISTS assets (
  id          SERIAL PRIMARY KEY,
  kind        TEXT NOT NULL,                 -- domain|keyword|email
  value       TEXT NOT NULL,
  enabled     BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kind, value)
);
