"use client"

/**
 * Rapport imprimable (export PDF zéro-coût via l'impression du navigateur).
 * Charge les findings persistés et produit une synthèse exécutive.
 */
import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"

interface DbRow {
  rule_name: string
  severity: string
  source: string
  source_url: string
  secret_masked: string
  confidence: number
  tlp: string
  mitre: { id: string }[]
}

const SEV_ORDER = ["critical", "high", "medium", "low", "info"]
const SEV_LABEL: Record<string, string> = {
  critical: "Critique",
  high: "Élevé",
  medium: "Moyen",
  low: "Faible",
  info: "Info",
}

export default function Report() {
  const [rows, setRows] = useState<DbRow[]>([])
  const [persisted, setPersisted] = useState(true)
  const [generatedAt, setGeneratedAt] = useState("")

  useEffect(() => {
    setGeneratedAt(new Date().toLocaleString("fr-FR"))
    fetch("/api/findings?limit=500")
      .then((r) => r.json())
      .then((d) => {
        setPersisted(Boolean(d.persisted))
        setRows(d.findings ?? [])
      })
      .catch(() => {})
  }, [])

  const stats = useMemo(() => {
    const bySev: Record<string, number> = {}
    for (const r of rows) bySev[r.severity] = (bySev[r.severity] ?? 0) + 1
    const critHigh = (bySev.critical ?? 0) + (bySev.high ?? 0)
    return { total: rows.length, bySev, critHigh }
  }, [rows])

  return (
    <main className="app-main mx-auto max-w-4xl px-4 py-10 print:py-0">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="font-heading text-2xl font-bold">Rapport CTI</h1>
        <Button onClick={() => window.print()}>Imprimer / PDF</Button>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card/60 p-8 print:border-0 print:bg-transparent print:p-0">
        {/* En-tête rapport */}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <div className="text-xl font-extrabold">
              <span className="text-primary">OCTUPUS</span> CTI
            </div>
            <p className="text-sm text-muted-foreground">Rapport de threat intelligence</p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            Généré le {generatedAt}
            <br />
            TLP:AMBER — diffusion restreinte
          </div>
        </div>

        {!persisted && (
          <p className="mt-4 text-sm text-amber-500">
            Aucune base configurée : rapport vide. Branchez un projet Neon pour
            persister les findings.
          </p>
        )}

        {/* Synthèse */}
        <section className="mt-6">
          <h2 className="font-heading text-lg font-semibold">Synthèse exécutive</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border p-3">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-xs text-muted-foreground">Findings</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-2xl font-bold text-red-500">{stats.critHigh}</div>
              <div className="text-xs text-muted-foreground">Critiques / Élevés</div>
            </div>
            {SEV_ORDER.slice(2).map((s) => (
              <div key={s} className="rounded-lg border border-border p-3">
                <div className="text-2xl font-bold">{stats.bySev[s] ?? 0}</div>
                <div className="text-xs text-muted-foreground">{SEV_LABEL[s]}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Détail */}
        <section className="mt-8">
          <h2 className="font-heading text-lg font-semibold">Détail des findings</h2>
          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2">Sévérité</th>
                <th className="py-2">Type</th>
                <th className="py-2">MITRE</th>
                <th className="py-2">Secret</th>
                <th className="py-2">Conf.</th>
                <th className="py-2">Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="py-2">{SEV_LABEL[r.severity] ?? r.severity}</td>
                  <td className="py-2">{r.rule_name}</td>
                  <td className="py-2 font-mono text-xs">
                    {(r.mitre ?? []).map((m) => m.id).join(", ") || "—"}
                  </td>
                  <td className="py-2 font-mono text-xs">{r.secret_masked}</td>
                  <td className="py-2 tabular-nums">{Math.round(r.confidence * 100)}%</td>
                  <td className="max-w-[160px] truncate py-2 text-xs">
                    <a href={r.source_url} className="text-primary">
                      {r.source}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <p className="mt-8 border-t border-border pt-4 text-xs text-muted-foreground">
          Aucun secret n'est stocké en clair (masque + SHA-256). Données classées
          TLP — diffusion selon le marquage. © OCTUPUS CTI.
        </p>
      </div>
    </main>
  )
}
