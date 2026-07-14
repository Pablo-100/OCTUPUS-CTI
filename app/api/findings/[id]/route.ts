/**
 * PATCH /api/findings/:id — met à jour le statut de triage.
 * Corps : { status: "new" | "triaged" | "false_positive" | "resolved" }
 */
import { NextResponse } from "next/server"
import { hasDb, updateFindingStatus } from "@/lib/db"

export const runtime = "nodejs"

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!hasDb()) {
    return NextResponse.json(
      { error: "Aucune base configurée (triage non persistable en local)" },
      { status: 400 }
    )
  }
  const { id } = await params
  const findingId = Number(id)
  if (!Number.isInteger(findingId)) {
    return NextResponse.json({ error: "id invalide" }, { status: 400 })
  }
  let body: { status?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 })
  }
  const ok = await updateFindingStatus(findingId, body.status ?? "")
  if (!ok) return NextResponse.json({ error: "statut invalide" }, { status: 400 })
  return NextResponse.json({ id: findingId, status: body.status })
}
