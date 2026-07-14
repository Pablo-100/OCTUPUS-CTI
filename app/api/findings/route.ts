/**
 * GET /api/findings — liste les findings persistés.
 * Query params : ?severity=critical&minConfidence=0.5&limit=100
 * Dégrade proprement (liste vide) si aucune base n'est configurée.
 */
import { NextResponse } from "next/server"
import { findingStats, hasDb, listFindings } from "@/lib/db"

export const runtime = "nodejs"

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const severity = searchParams.get("severity") ?? undefined
  const minConfidence = Number(searchParams.get("minConfidence") ?? "0") || 0
  const limit = Number(searchParams.get("limit") ?? "100") || 100

  const [findings, stats] = await Promise.all([
    listFindings({ severity, minConfidence, limit }),
    findingStats(),
  ])

  return NextResponse.json({ persisted: hasDb(), stats, findings })
}
