/**
 * Export STIX 2.1.
 * - GET  : bundle des findings persistés (nécessite une base).
 * - POST : bundle à partir de findings fournis (utile en local sans base).
 *   Corps : { findings: Finding[] }
 *
 * Le bundle est interopérable avec OpenCTI / MISP / ThreatConnect.
 */
import { NextResponse } from "next/server"
import { listFindings } from "@/lib/db"
import { findingsToStix, type StixInput } from "@/lib/stix"
import type { Finding, TLP } from "@/lib/types"

export const runtime = "nodejs"

const asTlp = (v: unknown): TLP =>
  v === "CLEAR" || v === "GREEN" || v === "AMBER" || v === "RED" ? v : "AMBER"

export async function GET() {
  const rows = await listFindings({ limit: 500 })
  const inputs: StixInput[] = rows.map((r) => ({
    ruleName: r.rule_name,
    ruleId: r.rule_id,
    severity: r.severity,
    confidence: r.confidence,
    secretMasked: r.secret_masked,
    secretHash: r.secret_hash,
    source: r.source,
    sourceUrl: r.source_url,
    tlp: asTlp(r.tlp),
    mitre: r.mitre ?? [],
    tags: r.tags ?? [],
    createdAt: r.first_seen,
  }))
  return stixResponse(inputs)
}

export async function POST(req: Request) {
  let body: { findings?: Finding[] }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 })
  }
  const inputs: StixInput[] = (body.findings ?? []).map((f) => ({
    ruleName: f.ruleName,
    ruleId: f.ruleId,
    severity: f.severity,
    confidence: f.confidence,
    secretMasked: f.secretMasked,
    secretHash: f.secretHash,
    source: f.source,
    sourceUrl: f.sourceUrl,
    tlp: asTlp(f.tlp),
    mitre: f.mitre ?? [],
    tags: f.tags ?? [],
  }))
  return stixResponse(inputs)
}

function stixResponse(inputs: StixInput[]) {
  const bundle = findingsToStix(inputs)
  return new NextResponse(JSON.stringify(bundle, null, 2), {
    headers: {
      "Content-Type": "application/stix+json;version=2.1",
      "Content-Disposition": 'attachment; filename="octupus-cti-bundle.json"',
    },
  })
}
