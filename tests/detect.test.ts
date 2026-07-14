/**
 * Tests du moteur de détection — partie critique pour la crédibilité du projet.
 * Lancer avec : bun test
 */
import { describe, expect, test } from "bun:test"
import { detect } from "@/lib/detect"
import { shannonEntropy, findHighEntropyTokens } from "@/lib/detect/entropy"
import { maskSecret, hashSecret, scoreConfidence } from "@/lib/detect/score"
import { RULES } from "@/lib/detect/rules"

const raw = (content: string, sourceUrl = "https://example.com/x") => ({
  source: "test",
  sourceUrl,
  content,
})

describe("shannonEntropy", () => {
  test("chaîne vide => 0", () => {
    expect(shannonEntropy("")).toBe(0)
  })
  test("caractère répété => entropie nulle", () => {
    expect(shannonEntropy("aaaaaaaa")).toBe(0)
  })
  test("chaîne aléatoire => entropie élevée", () => {
    expect(shannonEntropy("aB9xQ2wE7rT4yU1iO6pL")).toBeGreaterThan(3.5)
  })
})

describe("détection de secrets connus", () => {
  test("AWS Access Key ID détectée", () => {
    const out = detect(raw("const key = 'AKIAZ9YQ7WXBCDPKRSTU'"))
    const f = out.find((x) => x.ruleId === "aws-access-key-id")
    expect(f).toBeDefined()
    expect(f!.confidence).toBeGreaterThan(0.7)
    expect(f!.severity).toBe("high")
  })

  test("GitHub PAT détecté avec forte confiance", () => {
    const out = detect(raw("token: ghp_aB9xQ2wE7rT4yUoiO6pLskJ8hGqfDbsZmNvC"))
    const f = out.find((x) => x.ruleId === "github-pat")
    expect(f).toBeDefined()
    expect(f!.confidence).toBeGreaterThan(0.7)
  })

  test("bloc de clé privée détecté", () => {
    const out = detect(raw("-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIB..."))
    expect(out.some((x) => x.ruleId === "private-key-block")).toBe(true)
  })
})

describe("réduction des faux positifs", () => {
  test("clé exemple AWS (contient EXAMPLE) => faible confiance", () => {
    const out = detect(raw("AKIAIOSFODNN7EXAMPLE"))
    const f = out.find((x) => x.ruleId === "aws-access-key-id")
    expect(f).toBeDefined()
    expect(f!.confidence).toBeLessThanOrEqual(0.2)
  })

  test("texte naturel => aucun secret à forte confiance", () => {
    const out = detect(
      raw("Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do.")
    )
    expect(out.every((x) => x.confidence < 0.5)).toBe(true)
  })
})

describe("masquage & hachage (aucun secret en clair)", () => {
  const secret = "AKIAZ9YQ7WXBCDPKRSTU"

  test("le masque ne contient pas la valeur complète", () => {
    const masked = maskSecret(secret)
    expect(masked).not.toBe(secret)
    expect(masked).toContain("•")
  })

  test("aucun finding ne contient le secret en clair", () => {
    const out = detect(raw(`key=${secret}`))
    for (const f of out) {
      expect(f.snippet.includes(secret)).toBe(false)
      expect(f.secretMasked.includes(secret)).toBe(false)
    }
  })

  test("le hash est déterministe (dédup/corrélation)", () => {
    expect(hashSecret(secret)).toBe(hashSecret(secret))
    expect(hashSecret(secret)).toHaveLength(64)
  })
})

describe("déduplication", () => {
  test("le même secret répété => un seul finding", () => {
    const s = "ghp_aB9xQ2wE7rT4yUoiO6pLskJ8hGqfDbsZmNvC"
    const out = detect(raw(`a=${s}\nb=${s}\nc=${s}`))
    expect(out.filter((x) => x.ruleId === "github-pat")).toHaveLength(1)
  })
})

describe("garde-fous", () => {
  test("toutes les regex de règles ont un id unique", () => {
    const ids = RULES.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  test("findHighEntropyTokens ignore les mots courts/naturels", () => {
    expect(findHighEntropyTokens("hello world this is fine")).toHaveLength(0)
  })
  test("scoreConfidence reste borné à [0,1]", () => {
    const c = scoreConfidence(RULES[0], "AKIAZ9YQ7WXBCDPKRSTU")
    expect(c).toBeGreaterThanOrEqual(0)
    expect(c).toBeLessThanOrEqual(1)
  })
})
