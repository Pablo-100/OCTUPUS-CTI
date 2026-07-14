"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface Asset {
  id: number
  kind: string
  value: string
  enabled: boolean
}

const KINDS = ["domain", "keyword", "email"] as const

export default function Perimeter() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [persisted, setPersisted] = useState(true)
  const [kind, setKind] = useState<(typeof KINDS)[number]>("domain")
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch("/api/assets")
    const data = await res.json()
    setPersisted(Boolean(data.persisted))
    setAssets(data.assets ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function add() {
    setError(null)
    const res = await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, value }),
    })
    const data = await res.json()
    if (!res.ok) {
      setError(data.error ?? "Erreur")
      return
    }
    setValue("")
    load()
  }

  async function remove(id: number) {
    await fetch(`/api/assets?id=${id}`, { method: "DELETE" })
    load()
  }

  return (
    <main className="app-main mx-auto max-w-4xl px-4 py-10">
      <p className="eyebrow">Surface de surveillance</p>
      <h1 className="mt-2 font-heading text-3xl font-bold">Périmètre</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Déclarez les actifs à surveiller (domaines, mots-clés, emails). Ces cibles
        alimenteront les collecteurs planifiés — le modèle « périmètre » des
        plateformes CTI pro (GitGuardian, SpyCloud…).
      </p>

      {!persisted && (
        <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-400">
          Aucune base configurée : le périmètre nécessite un projet Neon dédié
          (<code>DATABASE_URL</code> dans <code>.env.local</code>).
        </div>
      )}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as (typeof KINDS)[number])}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm"
          disabled={!persisted}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="ex. mon-entreprise.com"
          className="sm:max-w-xs"
          disabled={!persisted}
          onKeyDown={(e) => e.key === "Enter" && value.trim() && add()}
        />
        <Button onClick={add} disabled={!persisted || !value.trim()}>
          Ajouter
        </Button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}

      <div className="mt-8 space-y-2">
        {assets.length === 0 ? (
          <div className="rounded-xl border border-border bg-white/[0.02] p-8 text-center text-sm text-muted-foreground">
            Aucun actif surveillé.
          </div>
        ) : (
          assets.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg border border-border bg-card/60 px-4 py-2.5"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-primary ring-1 ring-primary/20">
                  {a.kind}
                </span>
                <span className="font-mono text-sm">{a.value}</span>
              </div>
              <button
                onClick={() => remove(a.id)}
                className="text-xs text-muted-foreground hover:text-red-400"
              >
                Supprimer
              </button>
            </div>
          ))
        )}
      </div>
    </main>
  )
}
