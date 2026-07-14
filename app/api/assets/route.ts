/**
 * Périmètre surveillé (watchlist).
 * - GET    : liste des assets.
 * - POST   : ajoute un asset { kind: "domain"|"keyword"|"email", value }.
 * - DELETE : ?id= supprime un asset.
 */
import { NextResponse } from "next/server"
import { addAsset, deleteAsset, hasDb, listAssets } from "@/lib/db"

export const runtime = "nodejs"

const KINDS = ["domain", "keyword", "email"]

export async function GET() {
  return NextResponse.json({ persisted: hasDb(), assets: await listAssets() })
}

export async function POST(req: Request) {
  if (!hasDb()) {
    return NextResponse.json(
      { error: "Aucune base configurée : le périmètre nécessite Neon." },
      { status: 400 }
    )
  }
  let body: { kind?: string; value?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 })
  }
  const kind = body.kind ?? ""
  const value = (body.value ?? "").trim()
  if (!KINDS.includes(kind) || !value) {
    return NextResponse.json(
      { error: "kind (domain|keyword|email) et value requis" },
      { status: 400 }
    )
  }
  return NextResponse.json({ asset: await addAsset(kind, value) })
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"))
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "id invalide" }, { status: 400 })
  }
  return NextResponse.json({ deleted: await deleteAsset(id) })
}
