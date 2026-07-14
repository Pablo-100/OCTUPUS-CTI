/**
 * Entropie de Shannon — mesure du "désordre" d'une chaîne.
 * Les secrets (clés, tokens) ont une entropie élevée ; le texte naturel non.
 * Sert à (1) valider un match de règle et (2) repérer des secrets inconnus.
 */

/**
 * Entropie de Shannon en bits par caractère.
 * @returns 0 pour une chaîne vide ; croît avec la diversité des caractères.
 */
export function shannonEntropy(input: string): number {
  if (!input) return 0
  const freq = new Map<string, number>()
  for (const ch of input) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1)
  }
  let entropy = 0
  const len = input.length
  for (const count of freq.values()) {
    const p = count / len
    entropy -= p * Math.log2(p)
  }
  return entropy
}

/** Motif d'un token candidat : chaînes type base64/hex assez longues. */
const TOKEN_RE = /[A-Za-z0-9+/=_-]{20,}/g

/**
 * Extrait les tokens à forte entropie d'un texte (candidats "secret inconnu").
 * @param text      contenu à analyser
 * @param minEntropy seuil d'entropie (défaut 3.5 bits/car — bon compromis
 *                   sensibilité/faux positifs pour du base64/hex).
 */
export function findHighEntropyTokens(
  text: string,
  minEntropy = 3.5
): { value: string; index: number; entropy: number }[] {
  const out: { value: string; index: number; entropy: number }[] = []
  for (const m of text.matchAll(TOKEN_RE)) {
    const value = m[0]
    const entropy = shannonEntropy(value)
    if (entropy >= minEntropy) {
      out.push({ value, index: m.index ?? 0, entropy })
    }
  }
  return out
}
