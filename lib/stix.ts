/**
 * Export STIX 2.1 — interopérabilité avec les plateformes CTI pro (OpenCTI,
 * MISP, ThreatConnect…). Chaque finding devient un objet `indicator` dont le
 * pattern référence le **hash** du secret (jamais la valeur en clair), plus des
 * `external_references` MITRE ATT&CK et un marquage TLP.
 *
 * Réf : OASIS STIX 2.1. Marquages TLP = marking-definition standard.
 */
import { randomUUID } from "node:crypto"
import type { MitreTechnique, TLP } from "@/lib/types"

/** IDs de marking-definition TLP standard (STIX 2.1). */
const TLP_MARKING: Record<TLP, string> = {
  CLEAR: "marking-definition--613f2e26-407d-48c7-9eca-b8e91df99dc9", // TLP:WHITE/CLEAR
  GREEN: "marking-definition--34098fce-860f-48ae-8e50-ebd3cc5e41da",
  AMBER: "marking-definition--f88d31f6-486f-44da-b317-01333bde0b82",
  RED: "marking-definition--5e57c739-391a-4eb3-b6be-7d15ca92d5ed",
}

const TLP_DEF: Record<TLP, { definition_type: string; name: string; definition: { tlp: string } }> = {
  CLEAR: { definition_type: "tlp", name: "TLP:CLEAR", definition: { tlp: "white" } },
  GREEN: { definition_type: "tlp", name: "TLP:GREEN", definition: { tlp: "green" } },
  AMBER: { definition_type: "tlp", name: "TLP:AMBER", definition: { tlp: "amber" } },
  RED: { definition_type: "tlp", name: "TLP:RED", definition: { tlp: "red" } },
}

/** Entrée normalisée pour la génération STIX (aucune valeur de secret en clair). */
export interface StixInput {
  ruleName: string
  ruleId: string
  severity: string
  confidence: number
  secretMasked: string
  secretHash: string
  source: string
  sourceUrl: string
  tlp: TLP
  mitre: MitreTechnique[]
  tags: string[]
  createdAt?: string
}

type StixObject = Record<string, unknown>

/** Construit un bundle STIX 2.1 à partir de findings. */
export function findingsToStix(items: StixInput[]): StixObject {
  const now = new Date().toISOString()
  const objects: StixObject[] = []
  const usedTlp = new Set<TLP>()

  for (const it of items) {
    const created = it.createdAt ?? now
    usedTlp.add(it.tlp)

    const externalRefs: StixObject[] = it.mitre.map((m: MitreTechnique) => ({
      source_name: "mitre-attack",
      external_id: m.id,
      url: m.url,
    }))
    externalRefs.push({ source_name: it.source, url: it.sourceUrl })

    objects.push({
      type: "indicator",
      spec_version: "2.1",
      id: `indicator--${randomUUID()}`,
      created,
      modified: created,
      name: `${it.ruleName} exposé (${it.secretMasked})`,
      description:
        `Secret potentiellement exposé détecté par OCTUPUS CTI. ` +
        `Sévérité ${it.severity}. Source : ${it.sourceUrl}.` +
        (it.tags.length ? ` Tags : ${it.tags.join(", ")}.` : ""),
      indicator_types: ["compromised"],
      // Pattern par hash SHA-256 (ne révèle pas le secret).
      pattern: `[artifact:hashes.'SHA-256' = '${it.secretHash}']`,
      pattern_type: "stix",
      valid_from: created,
      confidence: Math.round(it.confidence * 100),
      labels: [it.ruleId, ...it.tags],
      external_references: externalRefs,
      object_marking_refs: [TLP_MARKING[it.tlp]],
    })
  }

  // Objets marking-definition TLP effectivement utilisés.
  for (const tlp of usedTlp) {
    objects.unshift({
      type: "marking-definition",
      spec_version: "2.1",
      id: TLP_MARKING[tlp],
      created: "2017-01-20T00:00:00.000Z",
      ...TLP_DEF[tlp],
    })
  }

  return {
    type: "bundle",
    id: `bundle--${randomUUID()}`,
    objects,
  }
}
