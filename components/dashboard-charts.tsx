"use client"

/**
 * Graphiques du dashboard (Recharts) — conçus selon la skill dataviz :
 * - Sévérité = palette STATUS (rouge→gris) avec légende + libellés + tooltip
 *   (l'identité n'est jamais portée par la couleur seule).
 * - Barres de magnitude (sources, MITRE) = teinte UNIQUE (violet de marque),
 *   pas d'arc-en-ciel.
 * - Grille discrète, marques fines, bouts arrondis, thème clair/sombre.
 */
import { useMemo } from "react"
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { FindingView } from "@/components/findings-table"

const SEV_ORDER = ["critical", "high", "medium", "low", "info"] as const
const SEV_COLOR: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#f59e0b",
  low: "#0ea5e9",
  info: "#64748b",
}
const VIOLET = "#8b5cf6" // teinte unique de marque pour les magnitudes
const CONF_COLOR = { low: "#0ea5e9", medium: "#f59e0b", high: "#ef4444" }

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--foreground)",
  fontSize: 12,
}
const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 }

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </div>
  )
}

export function DashboardCharts({ findings }: { findings: FindingView[] }) {
  const { bySeverity, bySource, byConfidence, byMitre, total } = useMemo(() => {
    const sev = new Map<string, number>()
    const src = new Map<string, number>()
    const conf = { Faible: 0, Moyenne: 0, Forte: 0 }
    const mitre = new Map<string, number>()
    for (const f of findings) {
      sev.set(f.severity, (sev.get(f.severity) ?? 0) + 1)
      src.set(f.source, (src.get(f.source) ?? 0) + 1)
      if (f.confidence >= 0.8) conf.Forte++
      else if (f.confidence >= 0.5) conf.Moyenne++
      else conf.Faible++
      for (const m of f.mitre ?? []) mitre.set(m.id, (mitre.get(m.id) ?? 0) + 1)
    }
    return {
      total: findings.length,
      bySeverity: SEV_ORDER.filter((s) => sev.has(s)).map((s) => ({
        name: s,
        value: sev.get(s) ?? 0,
      })),
      bySource: [...src.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      byConfidence: [
        { name: "Faible", value: conf.Faible, fill: CONF_COLOR.low },
        { name: "Moyenne", value: conf.Moyenne, fill: CONF_COLOR.medium },
        { name: "Forte", value: conf.Forte, fill: CONF_COLOR.high },
      ],
      byMitre: [...mitre.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6),
    }
  }, [findings])

  if (total === 0) return null

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Sévérité — donut, palette status + légende + tooltip */}
      <Panel title="Répartition par sévérité">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={bySeverity}
              dataKey="value"
              nameKey="name"
              innerRadius={55}
              outerRadius={90}
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
            >
              {bySeverity.map((d) => (
                <Cell key={d.name} fill={SEV_COLOR[d.name]} />
              ))}
              <LabelList dataKey="value" position="outside" style={axisTick} />
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
            <Legend
              iconType="circle"
              formatter={(v) => <span className="text-xs text-muted-foreground">{v}</span>}
            />
          </PieChart>
        </ResponsiveContainer>
      </Panel>

      {/* Confiance — barres, couleurs status + libellés directs */}
      <Panel title="Distribution de la confiance">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={byConfidence} barCategoryGap="30%">
            <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.3 }} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={80}>
              {byConfidence.map((d) => (
                <Cell key={d.name} fill={d.fill} />
              ))}
              <LabelList dataKey="value" position="top" style={axisTick} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      {/* Sources — barres horizontales, teinte unique */}
      <Panel title="Findings par source">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={bySource} layout="vertical" barCategoryGap="30%">
            <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={80} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.3 }} />
            <Bar dataKey="value" fill={VIOLET} radius={[0, 4, 4, 0]} maxBarSize={28}>
              <LabelList dataKey="value" position="right" style={axisTick} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      {/* MITRE ATT&CK — barres horizontales, teinte unique */}
      <Panel title="Top techniques MITRE ATT&CK">
        {byMitre.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
            Aucune technique mappée sur ce lot.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={byMitre} layout="vertical" barCategoryGap="25%">
              <XAxis type="number" tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={80} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.3 }} />
              <Bar dataKey="value" fill={VIOLET} radius={[0, 4, 4, 0]} maxBarSize={22}>
                <LabelList dataKey="value" position="right" style={axisTick} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Panel>
    </div>
  )
}
