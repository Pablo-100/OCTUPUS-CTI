"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { FindingsTable, type FindingView } from "@/components/findings-table"
import { DashboardCharts } from "@/components/dashboard-charts"

interface ScanResult {
  itemsScanned: number
  findingsTotal: number
  findingsNew: number
  persisted: boolean
  notified?: string[]
  findings: RawFinding[]
  error?: string
}

interface RawFinding {
  source: string
  sourceUrl: string
  ruleId: string
  ruleName: string
  severity: string
  secretMasked: string
  confidence: number
  entropy: number
  tlp?: string
  mitre?: { id: string; name: string; url: string }[]
  tags?: string[]
}

interface DbRow {
  id: number
  source: string
  source_url: string
  rule_id: string
  rule_name: string
  severity: string
  secret_masked: string
  confidence: number
  entropy: number
  tlp: string
  mitre: { id: string; name: string; url: string }[]
  tags: string[]
  status: string
}

const PRESETS = [
  { label: "AWS keys", q: "AKIA in:file" },
  { label: "Google API keys", q: "AIza in:file" },
  { label: ".env leaks", q: "filename:.env DB_PASSWORD" },
]

const fromScan = (r: RawFinding): FindingView => ({
  ruleName: r.ruleName,
  ruleId: r.ruleId,
  severity: r.severity,
  source: r.source,
  sourceUrl: r.sourceUrl,
  secretMasked: r.secretMasked,
  confidence: r.confidence,
  entropy: r.entropy,
  tlp: r.tlp,
  mitre: r.mitre ?? [],
  tags: r.tags ?? [],
})

const fromDb = (r: DbRow): FindingView => ({
  id: r.id,
  ruleName: r.rule_name,
  ruleId: r.rule_id,
  severity: r.severity,
  source: r.source,
  sourceUrl: r.source_url,
  secretMasked: r.secret_masked,
  confidence: r.confidence,
  entropy: r.entropy,
  tlp: r.tlp,
  mitre: r.mitre ?? [],
  tags: r.tags ?? [],
  status: r.status,
})

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <Card size="sm" className="flex-1">
      <CardContent className="py-1">
        <div className={`text-2xl font-bold tabular-nums ${accent ?? ""}`}>{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  )
}

export default function Dashboard() {
  const [query, setQuery] = useState("AKIA in:file")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [findings, setFindings] = useState<FindingView[]>([])
  const [persisted, setPersisted] = useState(false)

  const loadFindings = useCallback(async () => {
    try {
      const res = await fetch("/api/findings?limit=200")
      const data = await res.json()
      setPersisted(Boolean(data.persisted))
      if (Array.isArray(data.findings)) setFindings(data.findings.map(fromDb))
    } catch {
      /* pas de base en local : on ignore */
    }
  }, [])

  useEffect(() => {
    loadFindings()
  }, [loadFindings])

  async function runScan() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "github", query }),
      })
      const data: ScanResult = await res.json()
      if (!res.ok || data.error) {
        setError(data.error ?? `Erreur ${res.status}`)
        return
      }
      setResult(data)
      if (data.persisted) await loadFindings()
      else setFindings(data.findings.map(fromScan))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur réseau")
    } finally {
      setLoading(false)
    }
  }

  async function changeStatus(id: number, status: string) {
    setFindings((prev) => prev.map((f) => (f.id === id ? { ...f, status } : f)))
    await fetch(`/api/findings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => {})
  }

  async function exportStix() {
    const res = await fetch("/api/stix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ findings }),
    })
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "octupus-cti-bundle.json"
    a.click()
    URL.revokeObjectURL(url)
  }

  const kpis = useMemo(() => {
    const total = findings.length
    const critHigh = findings.filter((f) => f.severity === "critical" || f.severity === "high").length
    const avg = total ? Math.round((findings.reduce((s, f) => s + f.confidence, 0) / total) * 100) : 0
    const sources = new Set(findings.map((f) => f.source)).size
    return { total, critHigh, avg, sources }
  }, [findings])

  return (
    <main className="app-main mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Threat Intelligence</p>
          <h1 className="mt-2 font-heading text-3xl font-bold">Dashboard des findings</h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/perimeter"
            className="rounded-full border border-border bg-white/5 px-4 py-2 text-sm text-foreground transition-colors hover:border-primary/50"
          >
            Périmètre
          </Link>
          <Button variant="outline" size="sm" onClick={exportStix} disabled={findings.length === 0}>
            Export STIX 2.1
          </Button>
          <Link
            href="/report"
            className="rounded-full border border-border bg-white/5 px-4 py-2 text-sm text-foreground transition-colors hover:border-primary/50"
          >
            Rapport
          </Link>
        </div>
      </div>

      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Collecte GitHub Code Search. Secrets masqués, notés (confiance/sévérité),
        cartographiés MITRE ATT&CK et marqués TLP.{" "}
        {!persisted && (
          <span className="text-amber-400">
            (Aucune base — résultats du dernier scan en mémoire ; triage non persistable.)
          </span>
        )}
      </p>

      {/* Formulaire de scan */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Requête GitHub Code Search, ex. AKIA in:file"
          className="sm:max-w-md"
          onKeyDown={(e) => e.key === "Enter" && !loading && runScan()}
        />
        <Button onClick={runScan} disabled={loading || !query.trim()}>
          {loading ? "Scan en cours…" : "Lancer le scan"}
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.q}
            onClick={() => setQuery(p.q)}
            className="rounded-full border border-border bg-white/5 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            {p.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
          {error.includes("GITHUB_TOKEN") && (
            <span className="mt-1 block text-xs text-red-400/80">
              Ajoutez un PAT GitHub dans .env.local (GITHUB_TOKEN=…) puis relancez.
            </span>
          )}
        </div>
      )}

      {result?.notified && result.notified.length > 0 && (
        <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-400">
          Alerte envoyée vers : {result.notified.join(", ")}
        </div>
      )}

      {/* KPI */}
      {findings.length > 0 && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Stat label="Findings" value={kpis.total} />
          <Stat label="Critiques / Élevés" value={kpis.critHigh} accent="text-red-400" />
          <Stat label="Confiance moyenne" value={`${kpis.avg}%`} />
          <Stat label="Sources" value={kpis.sources} />
        </div>
      )}

      {/* Graphiques */}
      {findings.length > 0 && (
        <div className="mt-6">
          <DashboardCharts findings={findings} />
        </div>
      )}

      {/* Table */}
      <div className="mt-6">
        <FindingsTable findings={findings} onStatusChange={persisted ? changeStatus : undefined} />
      </div>
    </main>
  )
}
