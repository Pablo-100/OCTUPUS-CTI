/**
 * Moteur de détection OCTUPUS CTI (fast path, TypeScript).
 * Pipeline : contenu brut -> règles + entropie -> masquage/hachage ->
 * scoring de confiance -> déduplication.
 *
 * Entrée : un `RawItem` remonté par un collecteur.
 * Sortie : des `Finding` sûrs à stocker (aucun secret en clair).
 */
import type { Finding, RawItem, Severity, TLP } from "@/lib/types"
import { findHighEntropyTokens, shannonEntropy } from "./entropy"
import { RULES } from "./rules"
import { dedupe, dedupKey } from "./dedup"
import { hashSecret, maskSecret, scoreConfidence } from "./score"

/** Politique TLP par défaut : un identifiant exposé est de la donnée sensible. */
function tlpFor(severity: Severity): TLP {
  if (severity === "critical" || severity === "high") return "AMBER"
  if (severity === "medium") return "GREEN"
  return "CLEAR"
}

/** Construit un extrait de contexte avec le secret déjà masqué. */
function makeSnippet(content: string, value: string, index: number, masked: string): string {
  const start = Math.max(0, index - 24)
  const end = Math.min(content.length, index + value.length + 24)
  let s = content.slice(start, end).split(value).join(masked)
  s = s.replace(/\s+/g, " ").trim()
  return `${start > 0 ? "…" : ""}${s}${end < content.length ? "…" : ""}`
}

/** Analyse un contenu et renvoie les findings dédupliqués. */
export function detect(item: RawItem): Finding[] {
  const findings: Finding[] = []
  const seenHashes = new Set<string>()

  // 1) Règles curées.
  for (const rule of RULES) {
    const re = new RegExp(rule.regex.source, rule.regex.flags.includes("g") ? rule.regex.flags : rule.regex.flags + "g")
    for (const m of item.content.matchAll(re)) {
      const value = m[1] ?? m[0]
      if (!value) continue
      if (rule.minEntropy && shannonEntropy(value) < rule.minEntropy) continue

      const secretHash = hashSecret(value)
      const masked = maskSecret(value)
      const finding: Finding = {
        source: item.source,
        sourceUrl: item.sourceUrl,
        ruleId: rule.id,
        ruleName: rule.name,
        severity: rule.severity,
        secretMasked: masked,
        secretHash,
        entropy: Number(shannonEntropy(value).toFixed(3)),
        confidence: scoreConfidence(rule, value),
        snippet: makeSnippet(item.content, value, m.index ?? 0, masked),
        dedupKey: dedupKey(rule.id, secretHash, item.sourceUrl),
        tlp: tlpFor(rule.severity),
        mitre: rule.mitre ?? [],
        tags: rule.tags ?? [],
        meta: item.meta,
      }
      findings.push(finding)
      seenHashes.add(secretHash)
    }
  }

  // 2) Détection générique par entropie (secrets de motif inconnu).
  //    Seuil volontairement élevé pour limiter les faux positifs ; confiance faible.
  for (const tok of findHighEntropyTokens(item.content, 4.2)) {
    if (tok.value.length < 24) continue
    const secretHash = hashSecret(tok.value)
    if (seenHashes.has(secretHash)) continue // déjà couvert par une règle
    const masked = maskSecret(tok.value)
    findings.push({
      source: item.source,
      sourceUrl: item.sourceUrl,
      ruleId: "entropy",
      ruleName: "High-entropy string",
      severity: "low",
      secretMasked: masked,
      secretHash,
      entropy: Number(tok.entropy.toFixed(3)),
      confidence: Math.min(0.4, 0.2 + (tok.entropy - 4.2) * 0.2),
      snippet: makeSnippet(item.content, tok.value, tok.index, masked),
      dedupKey: dedupKey("entropy", secretHash, item.sourceUrl),
      tlp: "CLEAR",
      mitre: [],
      tags: ["entropy"],
      meta: item.meta,
    })
    seenHashes.add(secretHash)
  }

  return dedupe(findings)
}

export { RULES } from "./rules"
export { shannonEntropy } from "./entropy"
