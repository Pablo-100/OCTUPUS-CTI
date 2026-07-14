/**
 * Déduplication des findings.
 * Un même secret peut apparaître plusieurs fois (même fichier, plusieurs
 * collectes). On calcule une clé stable et on ne garde qu'une occurrence,
 * en conservant celle de plus forte confiance.
 */
import { createHash } from "node:crypto"
import type { Finding } from "@/lib/types"

/**
 * Clé de dédup : règle + hash du secret + URL source.
 * Le même secret exposé à deux URLs différentes reste deux findings distincts
 * (deux expositions à corriger), ce qui est le comportement voulu.
 */
export function dedupKey(ruleId: string, secretHash: string, sourceUrl: string): string {
  return createHash("sha256")
    .update(`${ruleId}|${secretHash}|${sourceUrl}`)
    .digest("hex")
    .slice(0, 32)
}

/** Réduit une liste de findings en gardant, par clé, le plus confiant. */
export function dedupe(findings: Finding[]): Finding[] {
  const best = new Map<string, Finding>()
  for (const f of findings) {
    const existing = best.get(f.dedupKey)
    if (!existing || f.confidence > existing.confidence) {
      best.set(f.dedupKey, f)
    }
  }
  return [...best.values()]
}
