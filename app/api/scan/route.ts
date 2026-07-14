/**
 * POST /api/scan — lance une collecte + détection pour une source donnée.
 * Corps : { source: "github", query: string, options?: {...} }
 *
 * Orchestration : collecteur -> moteur de détection -> persistance (dédup).
 * Runtime Node (le moteur utilise node:crypto).
 */
import { NextResponse } from "next/server"
import { collectGitHub } from "@/lib/collectors/github"
import { detect } from "@/lib/detect"
import { hasDb, saveFindings } from "@/lib/db"
import { sendAlerts } from "@/lib/alert"
import type { Finding } from "@/lib/types"

export const runtime = "nodejs"

export async function POST(req: Request) {
  let body: { source?: string; query?: string; options?: Record<string, unknown> }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 })
  }

  const source = body.source ?? "github"
  const query = (body.query ?? "").trim()
  if (source !== "github") {
    return NextResponse.json(
      { error: `Source non supportée en MVP : ${source}` },
      { status: 400 }
    )
  }
  if (!query) {
    return NextResponse.json({ error: "Paramètre 'query' requis" }, { status: 400 })
  }

  try {
    const items = await collectGitHub(query, body.options ?? {})
    const findings: Finding[] = items.flatMap((it) => detect(it))

    // Dédup inter-items sur la même exécution.
    const byKey = new Map<string, Finding>()
    for (const f of findings) {
      const prev = byKey.get(f.dedupKey)
      if (!prev || f.confidence > prev.confidence) byKey.set(f.dedupKey, f)
    }
    const unique = [...byKey.values()]

    const findingsNew = await saveFindings(unique)
    const notified = await sendAlerts(unique)

    return NextResponse.json({
      source,
      query,
      itemsScanned: items.length,
      findingsTotal: unique.length,
      findingsNew,
      persisted: hasDb(),
      notified,
      // Aperçu (déjà masqué). Utile en local sans base.
      findings: unique
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 50),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur inconnue"
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
