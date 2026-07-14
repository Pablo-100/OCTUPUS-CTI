/**
 * Masquage, hachage et scoring de confiance des secrets détectés.
 *
 * Principe sécurité central : on ne conserve JAMAIS le secret en clair.
 * - `maskSecret` produit une version affichable partielle.
 * - `hashSecret` produit un SHA-256 servant à la dédup/corrélation.
 */
import { createHash } from "node:crypto"
import type { DetectionRule } from "@/lib/types"
import { shannonEntropy } from "./entropy"

/** Règles à préfixe fournisseur : très haute spécificité => confiance de base élevée. */
const HIGH_SPECIFICITY = new Set([
  "aws-access-key-id",
  "aws-secret-access-key",
  "github-pat",
  "github-fine-grained-pat",
  "google-api-key",
  "slack-token",
  "stripe-secret-key",
  "private-key-block",
  "npm-token",
])

/** Marqueurs de valeurs factices (exemples de doc, placeholders) => faux positifs. */
const PLACEHOLDER_RE =
  /(EXAMPLE|XXXX|0000|1234|your[_-]?|changeme|placeholder|dummy|sample|test[_-]?key|fake|redacted|\*{3,}|•{3,})/i

/** SHA-256 hexadécimal de la valeur en clair. */
export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex")
}

/**
 * Masque un secret : conserve un court préfixe/suffixe pour l'identification
 * visuelle, remplace le milieu par des points. Ne révèle jamais assez pour
 * reconstituer la valeur.
 */
export function maskSecret(value: string): string {
  const len = value.length
  if (len <= 8) return "•".repeat(len)
  const head = value.slice(0, 4)
  const tail = value.slice(-2)
  const dots = "•".repeat(Math.min(len - 6, 12))
  return `${head}${dots}${tail}`
}

/**
 * Calcule une confiance [0..1].
 * Combine la spécificité de la règle, l'entropie de la valeur et une pénalité
 * si la valeur ressemble à un exemple/placeholder.
 */
export function scoreConfidence(rule: DetectionRule, value: string): number {
  let base: number
  if (rule.id === "generic-api-key") base = 0.45
  else if (rule.id === "jwt" || rule.id === "slack-webhook") base = 0.55
  else if (HIGH_SPECIFICITY.has(rule.id)) base = 0.9
  else base = 0.6

  // Boost d'entropie (les clés d'API/tokens sont très aléatoires).
  const entropy = shannonEntropy(value)
  if (entropy >= 4.5) base += 0.08
  else if (entropy >= 4.0) base += 0.04

  // Pénalité placeholder/exemple.
  if (PLACEHOLDER_RE.test(value)) base = Math.min(base, 0.2)

  return Math.max(0, Math.min(1, Number(base.toFixed(3))))
}

/** Rang numérique de sévérité (utile pour trier). */
export function severityRank(s: string): number {
  return { critical: 4, high: 3, medium: 2, low: 1, info: 0 }[s] ?? 0
}
