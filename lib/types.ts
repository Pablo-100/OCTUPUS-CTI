/**
 * Types partagés du domaine OCTUPUS CTI.
 * Un « finding » = un secret / une fuite potentielle détecté dans un contenu public.
 */

export type Severity = "critical" | "high" | "medium" | "low" | "info"

/** Confiance normalisée [0..1] qu'un finding soit un vrai secret exploitable. */
export type Confidence = number

/**
 * Traffic Light Protocol (FIRST.org) — gouvernance du partage de la donnée.
 * CLEAR (public) · GREEN (communauté) · AMBER (org, besoin d'en connaître) · RED (nominatif).
 */
export type TLP = "CLEAR" | "GREEN" | "AMBER" | "RED"

/** Technique MITRE ATT&CK associée (ex. T1552.001 « Credentials In Files »). */
export interface MitreTechnique {
  id: string
  name: string
  url: string
}

/**
 * Contenu brut remonté par un collecteur (GitHub, Pastebin-like, etc.)
 * avant passage dans le moteur de détection.
 */
export interface RawItem {
  /** Identifiant de la source, ex. "github". */
  source: string
  /** URL publique d'origine (permet à l'analyste de vérifier manuellement). */
  sourceUrl: string
  /** Contenu textuel à analyser. */
  content: string
  /** Métadonnées libres propres à la source (repo, path, auteur…). */
  meta?: Record<string, unknown>
}

/** Une règle de détection de motif de secret. */
export interface DetectionRule {
  id: string
  name: string
  description: string
  severity: Severity
  /** Regex du motif. Le premier groupe capturant, s'il existe, est le secret. */
  regex: RegExp
  /**
   * Entropie de Shannon minimale requise sur la valeur capturée pour valider
   * le match (réduit les faux positifs des motifs génériques). Optionnel.
   */
  minEntropy?: number
  /** Techniques MITRE ATT&CK couvertes par cette règle. */
  mitre?: MitreTechnique[]
  /** Étiquettes libres (ex. "cloud", "aws", "payment"). */
  tags?: string[]
}

/** Résultat brut d'un match de règle, avant scoring/masquage. */
export interface RuleMatch {
  rule: DetectionRule
  /** Valeur du secret capturé. */
  value: string
  /** Position du match dans le contenu. */
  index: number
}

/** Un secret/fuite détecté, prêt à être stocké et affiché. */
export interface Finding {
  /** Source et provenance. */
  source: string
  sourceUrl: string
  /** Règle qui a déclenché (ou "entropy" pour la détection générique). */
  ruleId: string
  ruleName: string
  severity: Severity
  /** Secret masqué — JAMAIS la valeur en clair (ex. "AKIA••••••••XY"). */
  secretMasked: string
  /** SHA-256 de la valeur en clair — permet dédup/corrélation sans stocker le secret. */
  secretHash: string
  /** Entropie de Shannon de la valeur (bits/caractère). */
  entropy: number
  /** Confiance [0..1]. */
  confidence: Confidence
  /** Extrait de contexte, secret déjà masqué. */
  snippet: string
  /** Clé de déduplication stable (même secret + même source = même clé). */
  dedupKey: string
  /** Marquage TLP (partage de la donnée). */
  tlp: TLP
  /** Techniques MITRE ATT&CK. */
  mitre: MitreTechnique[]
  /** Étiquettes. */
  tags: string[]
  /** Métadonnées de la source. */
  meta?: Record<string, unknown>
}
